// Whop webhooks (owner, 2026-11-24: Whop payouts) are checked with the Standard Webhooks signature, so
// nobody but Whop can mark a withdrawal paid. Also the Whop payout account format.
import { createHmac } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { methodOf, parseWhop } from '@/lib/crypto-wallets'

const SECRET = 'ws_test_secret_123'
let verifyWebhook: typeof import('@/server/whop').verifyWebhook
let checkWebhook: typeof import('@/server/whop').checkWebhook
let accountReady: typeof import('@/server/whop').accountReady

beforeAll(async () => {
  process.env.WHOP_WEBHOOK_SECRET = SECRET
  ;({ verifyWebhook, checkWebhook, accountReady } = await import('@/server/whop'))
})

function signed(body: string, ts: number, id = 'msg_1', secret = SECRET) {
  const sig = createHmac('sha256', secret).update(`${id}.${ts}.${body}`).digest('base64')
  return new Headers({ 'webhook-id': id, 'webhook-timestamp': String(ts), 'webhook-signature': `v1,${sig}` })
}

describe('Whop webhooks', () => {
  const body = '{"type":"transfer.completed","data":{"id":"ctt_1"}}'
  const now = Date.now()
  const ts = Math.floor(now / 1000)

  it('accepts a correctly signed, fresh request', () => {
    expect(verifyWebhook(signed(body, ts), body, now)).toBe(true)
  })
  it('refuses a changed body, a wrong secret, a stale timestamp or no signature', () => {
    expect(verifyWebhook(signed(body, ts), body.replace('ctt_1', 'ctt_2'), now)).toBe(false)
    expect(verifyWebhook(signed(body, ts, 'msg_1', 'ws_other'), body, now)).toBe(false)
    expect(verifyWebhook(signed(body, ts - 600), body, now)).toBe(false)
    expect(verifyWebhook(new Headers(), body, now)).toBe(false)
  })
  it('says why a request was refused', () => {
    expect(checkWebhook(signed(body, ts, 'msg_1', 'ws_other'), body, now)).toEqual({
      ok: false,
      reason: 'bad_signature',
    })
    expect(checkWebhook(signed(body, ts - 600), body, now)).toEqual({ ok: false, reason: 'stale' })
    expect(checkWebhook(new Headers(), body, now)).toEqual({ ok: false, reason: 'missing_headers' })
  })
})

// Whop's published test vector (docs.whop.com/developer/guides/webhooks), and the ways the secret is
// easily mis-pasted into the hosting settings. Whop disabled our webhook on 2026-12-09 after it refused
// every delivery for three days.
describe('Whop webhook secret', () => {
  const WHOP = 'ws_0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
  const vector = '{"id":"msg_bQPHmO2eBnHYtWWuxAN9K3Xd","type":"payment.succeeded","api_version":"v1"}'
  const headers = () =>
    new Headers({
      'webhook-id': 'msg_bQPHmO2eBnHYtWWuxAN9K3Xd',
      'webhook-timestamp': '1786381404',
      'webhook-signature': 'v1,046B11XXOpx7zrQSTM+XYW8FwYZ+NqHCuvMDAF5Wr/A=',
    })
  // The settings are read once per process, so each saved secret gets a fresh copy of the module.
  async function checkWith(saved: string) {
    process.env.WHOP_WEBHOOK_SECRET = saved
    vi.resetModules()
    const m = await import('@/server/whop')
    return m.checkWebhook(headers(), vector, 1786381404_000)
  }
  afterAll(() => {
    process.env.WHOP_WEBHOOK_SECRET = SECRET
    vi.resetModules()
  })

  it("matches Whop's own example", async () => {
    expect(await checkWith(WHOP)).toEqual({ ok: true })
  })
  it('forgives spaces, quotes, and the secret saved base64-encoded', async () => {
    for (const saved of [` ${WHOP}\n`, `"${WHOP}"`, Buffer.from(WHOP).toString('base64')])
      expect(await checkWith(saved), saved).toEqual({ ok: true })
  })
  it('takes a Standard Webhooks whsec_ secret', async () => {
    expect(await checkWith(`whsec_${Buffer.from(WHOP).toString('base64')}`)).toEqual({ ok: true })
  })
  it('still refuses another secret, and none at all', async () => {
    expect(await checkWith(WHOP.replace('0123', '9999'))).toEqual({ ok: false, reason: 'bad_signature' })
    expect(await checkWith('')).toEqual({ ok: false, reason: 'no_secret' })
  })
})

describe('Whop payout accounts', () => {
  it('reads the saved account and its method', () => {
    expect(parseWhop('whop:biz_abc123')).toBe('biz_abc123')
    expect(parseWhop('whop:biz_abc; drop')).toBeNull()
    expect(methodOf('whop:biz_abc123')).toBe('whop')
  })
  it('is ready only when Whop approved the ID check and nothing is left to do', () => {
    expect(accountReady({ id: 'biz_1', verification: { individual: { status: 'approved' } } })).toBe(true)
    expect(accountReady({ id: 'biz_1', verification: { individual: { status: 'pending' } } })).toBe(false)
    expect(
      accountReady({ id: 'biz_1', verification: { individual: { status: 'approved' } }, required_actions: [{}] }),
    ).toBe(false)
    expect(
      accountReady({
        id: 'biz_1',
        verification: { individual: { status: 'approved' } },
        capabilities: { transfer: 'pending' },
      }),
    ).toBe(false)
  })
})
