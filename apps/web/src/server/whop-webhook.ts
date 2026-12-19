import 'server-only'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { env } from '@mde/config'
import { db, tables } from '@mde/db'
import { and, eq, isNotNull, lt, sql } from 'drizzle-orm'
import { call, whopEnabled, WhopError } from './whop'
import { checkWhopTransfer } from './whop-payouts'

// The platform looks after its own Whop webhook (owner, 2026-12-18: "can't you just do it"). Whop
// disabled the hand-made one on 2026-12-09 after three days of refusals, and fixing it meant copying a
// secret between Whop's dashboard and the hosting settings. Now the server, with the Whop API key it
// already has, checks its webhook when it starts and every hour: it turns it back on if Whop switched
// it off, and creates a new one (keeping the secret Whop shows once, encrypted) if there is none. A
// secret in WHOP_WEBHOOK_SECRET is still accepted too. Payouts Whop already sent are also settled by
// asking Whop directly, so a lost webhook never leaves a withdrawal waiting.

const SETTING = 'whop_webhook'
export const WHOP_WEBHOOK_EVENTS = [
  'transfer.completed',
  'transfer.failed',
  'membership.activated',
  'membership.updated',
  'payment.succeeded',
  'payment.failed',
] as const

type Stored = { id: string; url: string; secret: string }
type WhopWebhook = { id: string; url: string; enabled: boolean; webhook_secret?: string | null }

export const webhookUrl = () => `${env().APP_URL.replace(/\/$/, '')}/api/whop/webhook`

// The stored secret is encrypted with a key derived from the Whop API key, so the database alone does
// not give it away. A new API key makes it unreadable, and the next check then makes a new webhook.
function cipherKey() {
  return createHash('sha256')
    .update(`mde-whop-webhook:${env().WHOP_API_KEY ?? ''}`)
    .digest()
}
export function sealSecret(secret: string) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', cipherKey(), iv)
  const body = Buffer.concat([c.update(secret, 'utf8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64')
}
export function openSecret(sealed: string): string | null {
  try {
    const b = Buffer.from(sealed, 'base64')
    const d = createDecipheriv('aes-256-gcm', cipherKey(), b.subarray(0, 12))
    d.setAuthTag(b.subarray(12, 28))
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')
  } catch {
    return null
  }
}

async function readStored(): Promise<Stored | null> {
  const [row] = await db().select().from(tables.settings).where(eq(tables.settings.key, SETTING))
  const v = row?.value as Partial<Stored> | undefined
  return v?.id && v.secret && v.url ? (v as Stored) : null
}

let cached: { at: number; secret: string | null } | null = null
/** The secret of the webhook the platform made, for checking signatures. Read at most once a minute. */
export async function storedWebhookSecret(): Promise<string | null> {
  if (cached && Date.now() - cached.at < 60_000) return cached.secret
  const s = await readStored()
  cached = { at: Date.now(), secret: s ? openSecret(s.secret) : null }
  return cached.secret
}

export type WebhookCheck = 'off' | 'ok' | 'reenabled' | 'updated' | 'created' | 'failed'

/** Make sure Whop has one working webhook to this site. Safe to run on every server at once. */
export async function ensureWhopWebhook(): Promise<WebhookCheck> {
  if (!whopEnabled() || !/^https:\/\//.test(env().APP_URL)) return 'off'
  const r = await ensureInner()
  // A server that found another one already checking records nothing, so it never hides that one's result.
  if (r.result !== 'busy')
    await recordWhopWebhook({
      check: { result: r.result, at: new Date().toISOString(), ...(r.error ? { error: r.error } : {}) },
    })
  return r.result === 'busy' ? 'ok' : r.result
}

async function ensureInner(): Promise<{ result: WebhookCheck | 'busy'; error?: string }> {
  const url = webhookUrl()
  try {
    return {
      result: await db().transaction(async (tx): Promise<WebhookCheck | 'busy'> => {
        // One server at a time; the others skip this round.
        const [lock] = await tx.execute<{ ok: boolean }>(
          sql`select pg_try_advisory_xact_lock(hashtext('whop_webhook')) as ok`,
        )
        if (!lock?.ok) return 'busy'
        const stored = await readStored()
        if (stored && openSecret(stored.secret)) {
          let hook: WhopWebhook | null = null
          try {
            hook = await call<WhopWebhook>('GET', `/webhooks/${encodeURIComponent(stored.id)}`)
          } catch (e) {
            if (!(e instanceof WhopError && e.status === 404)) throw e
          }
          if (hook) {
            if (hook.enabled && hook.url === url) return 'ok'
            await call('PATCH', `/webhooks/${encodeURIComponent(stored.id)}`, { enabled: true, url })
            log('whop webhook turned back on', { id: stored.id })
            return hook.enabled ? 'updated' : 'reenabled'
          }
        }
        const made = await call<WhopWebhook>('POST', '/webhooks', {
          url,
          events: WHOP_WEBHOOK_EVENTS,
          enabled: true,
          title: 'Platform (managed automatically)',
        })
        if (!made.webhook_secret) throw new WhopError('webhooks: Whop did not return the secret', 0)
        const value: Stored = { id: made.id, url, secret: sealSecret(made.webhook_secret) }
        await tx
          .insert(tables.settings)
          .values({ key: SETTING, value })
          .onConflictDoUpdate({ target: tables.settings.key, set: { value, updatedAt: new Date() } })
        cached = null
        await switchOffOthers(made.id, url)
        log('whop webhook created', { id: made.id })
        return 'created'
      }),
    }
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e)
    log('whop webhook check failed', { error }, 'warn')
    return { result: 'failed', error: error.slice(0, 200) }
  }
}

/**
 * Ask Whop to send the platform's webhook a sample event (2026-12-19, owner: "can we do a test?").
 * A sample transfer names a transfer no withdrawal has, so it changes nothing. Returns what Whop got
 * back from this site.
 */
export async function sendWhopTestEvent(event = 'transfer.completed') {
  const stored = await readStored()
  if (!whopEnabled() || !stored) return { ok: false as const, reason: 'no_webhook' }
  try {
    const r = await call<{ status: number; body: string; success: boolean }>(
      'POST',
      `/webhooks/${encodeURIComponent(stored.id)}/test`,
      { event },
    )
    return { ok: !!r.success, status: r.status, body: String(r.body ?? '').slice(0, 200) }
  } catch (e) {
    return { ok: false as const, reason: e instanceof Error ? e.message.slice(0, 200) : String(e) }
  }
}

// What the live site can show about its Whop webhook (2026-12-19, owner: "does the webhook work now?").
// Times, event types and refusal reasons only: never a secret, an id or a body.
const STATUS = 'whop_webhook_status'
export type WhopWebhookStatus = {
  check?: { result: WebhookCheck; at: string; error?: string }
  lastAccepted?: { at: string; type: string | null }
  lastRefused?: { at: string; reason: string }
}

/** Merge into the recorded status. Never throws: a webhook is answered whether or not this is saved. */
export async function recordWhopWebhook(patch: WhopWebhookStatus) {
  try {
    await db()
      .insert(tables.settings)
      .values({ key: STATUS, value: patch })
      .onConflictDoUpdate({
        target: tables.settings.key,
        set: { value: sql`${tables.settings.value} || ${JSON.stringify(patch)}::jsonb`, updatedAt: new Date() },
      })
  } catch (e) {
    log('whop webhook status not saved', { error: e instanceof Error ? e.message : String(e) }, 'warn')
  }
}

export async function whopWebhookStatus(): Promise<WhopWebhookStatus> {
  const [row] = await db().select().from(tables.settings).where(eq(tables.settings.key, STATUS))
  return (row?.value as WhopWebhookStatus | undefined) ?? {}
}

/** Older webhooks to the same address are switched off (not deleted), so no event arrives twice. */
async function switchOffOthers(keep: string, url: string) {
  const company = env().WHOP_COMPANY_ID
  if (!company) return
  try {
    const list = await call<{ data?: WhopWebhook[] }>(
      'GET',
      `/webhooks?account_id=${encodeURIComponent(company)}&first=100`,
    )
    for (const h of list.data ?? [])
      if (h.id !== keep && h.url === url && h.enabled)
        await call('PATCH', `/webhooks/${encodeURIComponent(h.id)}`, { enabled: false })
  } catch (e) {
    log('whop old webhooks not checked', { error: e instanceof Error ? e.message : String(e) }, 'warn')
  }
}

/** Ask Whop about every Whop payout sent more than ten minutes ago and not yet settled. */
export async function settleSentWhopWithdrawals(now = new Date()) {
  if (!whopEnabled()) return { checked: 0 }
  const rows = await db()
    .select({ id: tables.withdrawals.id })
    .from(tables.withdrawals)
    .where(
      and(
        eq(tables.withdrawals.method, 'whop'),
        eq(tables.withdrawals.status, 'sent'),
        isNotNull(tables.withdrawals.partnerReference),
        lt(tables.withdrawals.updatedAt, new Date(now.getTime() - 10 * 60_000)),
      ),
    )
    .limit(50)
  let checked = 0
  for (const r of rows) {
    try {
      await checkWhopTransfer(r.id)
      checked++
    } catch (e) {
      log('whop payout check failed', { withdrawal: r.id, error: e instanceof Error ? e.message : String(e) }, 'warn')
    }
  }
  return { checked }
}

function log(msg: string, extra: Record<string, unknown>, level: 'info' | 'warn' = 'info') {
  console[level](JSON.stringify({ level, msg, ...extra }))
}
