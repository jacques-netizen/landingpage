// The platform looks after its own Whop webhook (owner, 2026-12-18): it creates one when there is none,
// keeps the secret Whop shows once (encrypted), turns it back on when Whop disables it, and accepts
// deliveries signed with that secret. Against a fake Whop API and a real database.
import { createHmac } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { runMigrations } from '../../../packages/db/src/migrate'

const DB_URL = 'postgres://postgres@localhost:5432/mde_test_whop_hook'
process.env.DATABASE_URL = DB_URL
process.env.WHOP_API_KEY = 'apik_test'
process.env.WHOP_COMPANY_ID = 'biz_test'
process.env.APP_URL = 'https://app.example.com'
delete process.env.WHOP_WEBHOOK_SECRET

type Hook = { id: string; url: string; enabled: boolean; events: string[] }
const hooks: Hook[] = [{ id: 'hook_old', url: 'https://app.example.com/api/whop/webhook', enabled: true, events: [] }]
const calls: string[] = []
let made = 0
let testSecret = ''
let server: Server
let sql: postgres.Sql
let mod: typeof import('@/server/whop-webhook')
let route: typeof import('@/app/api/whop/webhook/route')

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      calls.push(`${req.method} ${req.url}`)
      expect(req.headers.authorization).toBe('Bearer apik_test')
      const send = (code: number, v: unknown) => {
        res.writeHead(code, { 'content-type': 'application/json' })
        res.end(JSON.stringify(v))
      }
      const id = req.url!.match(/^\/webhooks\/([^/?]+)/)?.[1]
      if (req.method === 'POST' && req.url!.endsWith('/test')) {
        // Whop sends the sample to the site and reports the site's answer; here the route is called directly.
        const secret = testSecret
        void route
          .POST(delivery(secret, JSON.parse(body).event) as never)
          .then(async (r) => send(200, { status: r.status, body: await r.text(), success: r.status === 200 }))
        return
      }
      if (req.method === 'POST' && req.url === '/webhooks') {
        const b = JSON.parse(body)
        const h = { id: `hook_new${++made}`, url: b.url, enabled: true, events: b.events }
        hooks.push(h)
        return send(200, { ...h, webhook_secret: `ws_made_secret_${made}` })
      }
      if (req.method === 'GET' && req.url!.startsWith('/webhooks?')) return send(200, { data: hooks })
      const h = hooks.find((x) => x.id === id)
      if (!h) return send(404, { error: { message: 'not found' } })
      if (req.method === 'GET') return send(200, { ...h, webhook_secret: null })
      if (req.method === 'PATCH') {
        Object.assign(h, JSON.parse(body))
        return send(200, h)
      }
      send(405, {})
    })
  })
  await new Promise<void>((r) => server.listen(0, r))
  process.env.WHOP_API_URL = `http://localhost:${(server.address() as AddressInfo).port}`

  const admin = postgres('postgres://postgres@localhost:5432/postgres', { max: 1, onnotice: () => {} })
  if (!(await admin`select 1 from pg_database where datname = 'mde_test_whop_hook'`).length)
    await admin.unsafe('create database mde_test_whop_hook')
  await admin.end()
  sql = postgres(DB_URL, { max: 1, onnotice: () => {} })
  await sql.unsafe('drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;')
  await runMigrations(DB_URL)
  mod = await import('@/server/whop-webhook')
  route = await import('@/app/api/whop/webhook/route')
})
afterAll(async () => {
  await sql?.end()
  server?.close()
})

function delivery(secret: string, type = 'transfer.completed') {
  const body = JSON.stringify({ id: 'msg_1', type, api_version: 'v1', data: { id: 'ctt_none' } })
  const ts = Math.floor(Date.now() / 1000)
  const sig = createHmac('sha256', secret).update(`msg_1.${ts}.${body}`).digest('base64')
  return new Request('https://app.example.com/api/whop/webhook', {
    method: 'POST',
    body,
    headers: { 'webhook-id': 'msg_1', 'webhook-timestamp': String(ts), 'webhook-signature': `v1,${sig}` },
  })
}

describe('the managed Whop webhook', () => {
  it('creates one with the events it needs, keeps the secret encrypted, and switches off the old one', async () => {
    expect(await mod.ensureWhopWebhook()).toBe('created')
    const created = hooks.find((h) => h.id === 'hook_new1')!
    expect(created.url).toBe('https://app.example.com/api/whop/webhook')
    expect(created.events).toEqual(expect.arrayContaining(['transfer.completed', 'transfer.failed']))
    expect(hooks.find((h) => h.id === 'hook_old')!.enabled).toBe(false)
    const [row] = await sql`select value from settings where key = 'whop_webhook'`
    expect(JSON.stringify(row!.value)).not.toContain('ws_made_secret_1')
    expect(await mod.storedWebhookSecret()).toBe('ws_made_secret_1')
  })

  it('accepts deliveries signed with that secret and refuses others', async () => {
    expect((await route.POST(delivery('ws_made_secret_1') as never)).status).toBe(200)
    expect((await route.POST(delivery('ws_wrong') as never)).status).toBe(401)
  })

  it('leaves a working webhook alone and turns a disabled one back on', async () => {
    expect(await mod.ensureWhopWebhook()).toBe('ok')
    expect(made).toBe(1)
    hooks.find((h) => h.id === 'hook_new1')!.enabled = false
    expect(await mod.ensureWhopWebhook()).toBe('reenabled')
    expect(hooks.find((h) => h.id === 'hook_new1')!.enabled).toBe(true)
    expect(made).toBe(1)
  })

  it('makes a new one when Whop no longer has it', async () => {
    hooks.splice(
      hooks.findIndex((h) => h.id === 'hook_new1'),
      1,
    )
    expect(await mod.ensureWhopWebhook()).toBe('created')
    expect(made).toBe(2)
  })

  it('records the last check and the last delivery accepted or refused, for the health check', async () => {
    expect(await mod.ensureWhopWebhook()).toBe('ok')
    await route.POST(delivery('ws_made_secret_2') as never)
    await route.POST(delivery('ws_wrong') as never)
    const s = await mod.whopWebhookStatus()
    expect(s.check).toMatchObject({ result: 'ok' })
    expect(s.lastAccepted).toMatchObject({ type: 'transfer.completed' })
    expect(s.lastRefused).toMatchObject({ reason: 'bad_signature' })
    expect(JSON.stringify(s)).not.toContain('ws_made_secret')
  })

  it('asks Whop to send a test event and reports what the site answered', async () => {
    testSecret = 'ws_made_secret_2'
    expect(await mod.sendWhopTestEvent()).toMatchObject({ ok: true, status: 200 })
    expect((await mod.whopWebhookStatus()).lastAccepted).toMatchObject({ type: 'transfer.completed' })
  })
})
