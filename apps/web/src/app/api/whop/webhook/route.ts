import { NextResponse, type NextRequest } from 'next/server'
import { checkWebhook } from '@/server/whop'
import { handleMemberBillingEvent } from '@/server/member-billing'
import { settleWhopTransfer } from '@/server/whop-payouts'
import { recordWhopWebhook, storedWebhookSecret } from '@/server/whop-webhook'

// The secret is the one in WHOP_WEBHOOK_SECRET or the one of the webhook the platform made itself
// (whop-webhook.ts). Whop tells us a transfer finished (owner, 2026-11-24: Whop payouts). Signed with the webhook secret
// (Standard Webhooks); anything unsigned, stale or tampered with is refused. Whop retries on any
// non-2xx, and settling a withdrawal twice changes nothing, so retries are safe.
export async function POST(req: NextRequest) {
  const body = await req.text()
  const check =
    body.length > 256_000
      ? ({ ok: false, reason: 'too_large' } as const)
      : checkWebhook(req.headers, body, Date.now(), [await storedWebhookSecret()])
  if (!check.ok) {
    // Logged (never the secret or the body) so a wrong secret shows up before Whop gives up on us.
    console.warn(
      JSON.stringify({
        level: 'warn',
        msg: 'whop webhook refused',
        reason: check.reason,
        id: req.headers.get('webhook-id'),
      }),
    )
    await recordWhopWebhook({ lastRefused: { at: new Date().toISOString(), reason: check.reason } })
    return NextResponse.json(
      { error: { code: 'bad_signature', message: 'Not a valid Whop webhook.' } },
      { status: 401 },
    )
  }
  let event: { type?: string; data?: { id?: string; status?: string; failure_reason?: string | null } }
  try {
    event = JSON.parse(body)
  } catch {
    return NextResponse.json({ error: { code: 'bad_body', message: 'Not JSON.' } }, { status: 400 })
  }
  await recordWhopWebhook({ lastAccepted: { at: new Date().toISOString(), type: event.type ?? null } })
  const t = event.data
  if ((event.type === 'transfer.completed' || event.type === 'transfer.failed') && t?.id) {
    await settleWhopTransfer({
      id: t.id,
      status: event.type === 'transfer.completed' ? 'succeeded' : 'failed',
      failure_reason: t.failure_reason ?? null,
    })
    // Membership and member campaign payments (owner, 2026-12-06), in member-billing.ts.
  } else await handleMemberBillingEvent(event)
  return NextResponse.json({ ok: true })
}
