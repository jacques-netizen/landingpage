import 'server-only'
import { env } from '@mde/config'
import { db, notify, tables, writeAudit, type DbOrTx } from '@mde/db'
import { formatDollars } from '@mde/money/dollars'
import { and, eq, inArray } from 'drizzle-orm'
import { call } from './whop'

// Paying in through Whop (owner, 2026-12-06): the $50 a month membership and member campaign budgets.
// Everything here is off unless the Whop values are set; without them staff add members and mark
// campaign budgets paid by hand. Built only on what Whop's docs confirm (docs.whop.com, Current API):
//   POST /checkout_configurations  (variant_id or an inline variant, metadata, redirect_url; answers
//                                   purchase_url; "metadata copied to payments and memberships")
//   GET  /memberships/{id}         (manage_url: where the buyer manages billing)
//   webhooks membership.activated, membership.deactivated, membership.updated, payment.succeeded,
//   payment.failed, signed with Standard Webhooks (checked in the route with verifyWebhook).
// Payload shapes differ between Whop API versions (a webhook can be pinned to a version), so the
// fields are read both ways: current_period_end or renewal_period_end, variant_id or plan.id, money as
// {amount: "500.00", currency} or as a plain number with a separate currency.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Card checkout for the membership: on only when every Whop value and the member plan are set. */
export function membershipCheckoutEnabled(): boolean {
  const e = env()
  return !!(e.WHOP_API_KEY && e.WHOP_COMPANY_ID && e.WHOP_WEBHOOK_SECRET && e.WHOP_MEMBER_PLAN_ID)
}

/**
 * Card payment of a campaign budget. Needs the same four values as the membership checkout, the member
 * plan included: production already has the first three for payouts, and this pay-in has not yet been
 * tried against Whop's live API, so it stays off until the owner sets WHOP_MEMBER_PLAN_ID on purpose.
 * Off: the member is told the team sends an invoice, and staff mark the request paid by hand.
 */
export function campaignCardPaymentEnabled(): boolean {
  return membershipCheckoutEnabled()
}

const appUrl = () => env().APP_URL.replace(/\/$/, '')

type CheckoutConfiguration = { id: string; purchase_url?: string | null }

function purchaseUrl(c: CheckoutConfiguration): string {
  if (!c.purchase_url || !/^https:\/\//.test(c.purchase_url)) throw new Error('Whop did not return a checkout link')
  return c.purchase_url
}

/** A Whop checkout for the member plan, carrying our user id; Whop sends them back to /member?joined=1. */
export async function createMembershipCheckoutUrl(viewer: { id: string; email: string }): Promise<string> {
  if (!membershipCheckoutEnabled()) throw new Error('Whop checkout is not set up')
  const e = env()
  const c = await call<CheckoutConfiguration>('POST', '/checkout_configurations', {
    account_id: e.WHOP_COMPANY_ID,
    variant_id: e.WHOP_MEMBER_PLAN_ID,
    metadata: { purpose: 'membership', user_id: viewer.id },
    redirect_url: `${appUrl()}/member?joined=1`,
  })
  return purchaseUrl(c)
}

/** Whole cents as the decimal dollars Whop's prices take ("1234.56"), with string maths only. */
export function centsToDecimal(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new Error('Money must be whole cents')
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`
}

/** A one-time Whop checkout for exactly a request's budget, carrying the request id. */
export async function createCampaignCheckoutUrl(r: { id: string; userId: string; budgetCents: number }) {
  if (!campaignCardPaymentEnabled()) throw new Error('Whop checkout is not set up')
  const e = env()
  const c = await call<CheckoutConfiguration>('POST', '/checkout_configurations', {
    account_id: e.WHOP_COMPANY_ID,
    variant: {
      account_id: e.WHOP_COMPANY_ID,
      title: 'Campaign budget',
      billing_type: 'one_time',
      initial_price: Number(centsToDecimal(r.budgetCents)),
      currency: 'usd',
    },
    metadata: { purpose: 'member_campaign', user_id: r.userId, member_campaign_request_id: r.id },
    redirect_url: `${appUrl()}/member/campaigns/${r.id}?paid=1`,
  })
  return purchaseUrl(c)
}

/** Where a member manages their Whop billing, from Whop's manage_url, or null when Whop has none. */
export async function manageBillingUrl(userId: string): Promise<string | null> {
  if (!membershipCheckoutEnabled()) return null
  const [m] = await db().select().from(tables.memberships).where(eq(tables.memberships.userId, userId))
  if (!m?.whopMembershipId) return null
  const w = await call<{ manage_url?: string | null }>('GET', `/memberships/${encodeURIComponent(m.whopMembershipId)}`)
  return w.manage_url && /^https:\/\//.test(w.manage_url) ? w.manage_url : null
}

// ---------- Reading Whop's payloads ----------

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const str = (v: unknown): string | null => (typeof v === 'string' && v.length <= 200 ? v : null)

/**
 * A Whop money value in whole cents, with string maths only: {amount: "500.00", currency: "usd"} (the
 * current shape) or a plain number of dollars with the currency beside it (older shapes). Null when it
 * is not a whole number of cents.
 */
export function whopMoneyCents(value: unknown, siblingCurrency?: unknown): { cents: number; currency: string } | null {
  const o = obj(value)
  const raw = o ? o.amount : value
  const currency = str(o ? o.currency : siblingCurrency)?.toLowerCase() ?? null
  const s = typeof raw === 'string' ? raw.trim() : typeof raw === 'number' && Number.isFinite(raw) ? String(raw) : null
  if (!s || !currency) return null
  const m = /^(\d{1,11})(?:\.(\d{1,2}))?$/.exec(s)
  if (!m) return null
  return { cents: Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')), currency }
}

/** A time from Whop: an ISO string or Unix seconds. */
export function whopTime(v: unknown): Date | null {
  if (typeof v === 'number' && Number.isSafeInteger(v) && v > 0) return new Date(v * 1000)
  if (typeof v === 'string' && v.length <= 40) {
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? null : d
  }
  return null
}

/**
 * Whop's membership status in our three words. trialing and completed keep access in Whop's docs;
 * past_due is the grace period after a failed payment (we keep access, as membershipIsActive does).
 * Anything we do not know returns null and changes nothing.
 */
export function ourMembershipStatus(whop: string | null): 'active' | 'past_due' | 'cancelled' | null {
  switch (whop) {
    case 'active':
    case 'trialing':
    case 'completed':
    case 'canceling':
      return 'active'
    case 'past_due':
    case 'unresolved':
      return 'past_due'
    case 'canceled':
    case 'cancelled':
    case 'expired':
      return 'cancelled'
    default:
      return null
  }
}

export type WhopEvent = { type?: unknown; data?: unknown }

export type BillingOutcome =
  | 'ignored'
  | 'not_our_plan'
  | 'unknown_user'
  | 'no_match'
  | 'membership_saved'
  | 'unknown_request'
  | 'already_paid'
  | 'paid'
  | 'amount_mismatch'
  | 'second_payment'

/** Membership and member campaign events from the Whop webhook. Safe to repeat. */
export async function handleMemberBillingEvent(event: WhopEvent): Promise<BillingOutcome> {
  const type = str(event.type)
  const data = obj(event.data)
  if (!type || !data) return 'ignored'
  // Off until the owner switches member billing on (all four Whop values, the plan included). Without
  // this, the webhook secret production already has for payouts would let any signed membership or
  // payment event through (code review, 2026-12-06).
  if (!membershipCheckoutEnabled()) return 'ignored'
  if (type === 'membership.activated' || type === 'membership.deactivated' || type === 'membership.updated')
    return membershipEvent(type, data)
  if (type === 'payment.succeeded') return paymentSucceeded(data)
  if (type === 'payment.failed') return paymentFailed(data)
  return 'ignored'
}

async function membershipEvent(type: string, m: Obj): Promise<BillingOutcome> {
  const whopId = str(m.id)
  if (!whopId?.startsWith('mem_')) return 'ignored'
  const plan = str(m.variant_id) ?? str(obj(m.plan)?.id) ?? str(m.plan_id)
  const ourPlan = env().WHOP_MEMBER_PLAN_ID
  if (!ourPlan || (plan && plan !== ourPlan)) return 'not_our_plan'
  const target =
    type === 'membership.activated'
      ? (ourMembershipStatus(str(m.status)) ?? 'active')
      : type === 'membership.deactivated'
        ? 'cancelled'
        : ourMembershipStatus(str(m.status))
  if (!target) return 'ignored'
  const periodEnd = whopTime(m.current_period_end) ?? whopTime(m.renewal_period_end)
  const metaUser = str(obj(m.metadata)?.user_id)
  const d = db()
  return d.transaction(async (tx) => {
    // The row this Whop membership already belongs to, else the user named in our metadata.
    const [byWhop] = await tx
      .select()
      .from(tables.memberships)
      .where(eq(tables.memberships.whopMembershipId, whopId))
      .for('update')
    let row = byWhop ?? null
    // A Whop membership we have not seen before must name our plan. One we already hold was checked
    // when it was first saved, so a later event without the plan field still applies to it.
    if (!row && plan !== ourPlan) return 'not_our_plan'
    if (!row && target !== 'cancelled') {
      if (!metaUser || !UUID.test(metaUser)) return 'unknown_user'
      const [u] = await tx.select({ id: tables.users.id }).from(tables.users).where(eq(tables.users.id, metaUser))
      if (!u) return 'unknown_user'
      const [had] = await tx
        .select()
        .from(tables.memberships)
        .where(eq(tables.memberships.userId, metaUser))
        .for('update')
      row = had ?? null
      if (!row) {
        await tx.insert(tables.memberships).values({
          userId: metaUser,
          status: target,
          source: 'whop',
          whopMembershipId: whopId,
          currentPeriodEnd: periodEnd,
        })
        await afterChange(tx, metaUser, null, { status: target, source: 'whop', whopMembershipId: whopId })
        return 'membership_saved'
      }
    }
    // Ending a membership only ever touches the row that holds this Whop membership, so a staff grant
    // or another Whop membership is never cancelled by it.
    if (!row) return 'no_match'
    const before = { status: row.status, source: row.source, whopMembershipId: row.whopMembershipId }
    // An ended membership (ended by Whop, or removed by staff) is only switched back on by Whop's
    // "activated" event, never by an "updated" one, which can arrive late or out of order.
    if (row.status === 'cancelled' && target !== 'cancelled' && type !== 'membership.activated') return 'ignored'
    const staffGrant = row.source === 'staff' && row.status !== 'cancelled'
    let next: { status: string; source: string; whopMembershipId: string | null; currentPeriodEnd: Date | null }
    if (staffGrant) {
      // A live staff grant stays as it is. We only note the Whop membership while it runs.
      next = {
        status: row.status,
        source: 'staff',
        whopMembershipId: target === 'cancelled' ? null : whopId,
        currentPeriodEnd: row.currentPeriodEnd,
      }
    } else if (target === 'cancelled') {
      next = { status: 'cancelled', source: row.source, whopMembershipId: whopId, currentPeriodEnd: periodEnd }
    } else {
      next = { status: target, source: 'whop', whopMembershipId: whopId, currentPeriodEnd: periodEnd }
    }
    const same =
      next.status === row.status &&
      next.source === row.source &&
      next.whopMembershipId === row.whopMembershipId &&
      (next.currentPeriodEnd?.getTime() ?? null) === (row.currentPeriodEnd?.getTime() ?? null)
    if (same) return 'membership_saved'
    // Another user's row may hold this Whop id only if Whop reused it; the unique index refuses that.
    await tx
      .update(tables.memberships)
      .set({ ...next, updatedAt: new Date() })
      .where(eq(tables.memberships.userId, row.userId))
    await afterChange(tx, row.userId, before, next)
    return 'membership_saved'
  })
}

async function afterChange(
  tx: DbOrTx,
  userId: string,
  before: { status: string } | null,
  after: { status: string; source: string; whopMembershipId: string | null },
) {
  await writeAudit(tx, { actorId: null, action: 'member.whop', entity: 'user', entityId: userId, before, after })
  const wasOn = before ? before.status !== 'cancelled' : false
  const isOn = after.status !== 'cancelled'
  if (!wasOn && isOn)
    await notify(tx, userId, 'membership', {
      title: 'Your membership is active',
      body: 'Welcome in. Your modules, campaigns and coaching are ready.',
      link: '/member',
    })
  else if (wasOn && !isOn)
    await notify(tx, userId, 'membership', {
      title: 'Your membership has ended',
      body: 'You can join again at any time.',
      link: '/join',
    })
  else if (before?.status === 'active' && after.status === 'past_due')
    await notify(tx, userId, 'membership', {
      title: 'Your membership payment did not go through',
      body: 'Whop will try your card again. Check your card details in Whop to keep your access.',
      link: '/member',
    })
}

async function paymentFailed(p: Obj): Promise<BillingOutcome> {
  const membershipId = str(p.membership_id) ?? str(p.membership) ?? str(obj(p.membership)?.id)
  if (!membershipId?.startsWith('mem_')) return 'ignored'
  const d = db()
  return d.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(tables.memberships)
      .where(eq(tables.memberships.whopMembershipId, membershipId))
      .for('update')
    if (!row || row.source !== 'whop' || row.status !== 'active') return row ? 'membership_saved' : 'no_match'
    await tx
      .update(tables.memberships)
      .set({ status: 'past_due', updatedAt: new Date() })
      .where(eq(tables.memberships.userId, row.userId))
    await afterChange(tx, row.userId, { status: row.status }, { ...row, status: 'past_due' })
    return 'membership_saved'
  })
}

async function toStaff(tx: DbOrTx, n: { title: string; body: string; link: string }) {
  const staff = await tx
    .selectDistinct({ id: tables.staffRoles.userId })
    .from(tables.staffRoles)
    .where(inArray(tables.staffRoles.role, ['admin', 'finance']))
  for (const { id } of staff) await notify(tx, id, 'campaign_event', n)
}

/**
 * A member campaign budget paid by card. Marks the request paid only when Whop's total and currency
 * match the budget exactly; anything else is left for staff, who are told. Repeating it changes nothing.
 */
async function paymentSucceeded(p: Obj): Promise<BillingOutcome> {
  const meta = obj(p.metadata)
  const requestId = str(meta?.member_campaign_request_id)
  const paymentId = str(p.id)
  if (!requestId || !paymentId?.startsWith('pay_')) return 'ignored'
  if (!UUID.test(requestId)) return 'unknown_request'
  const status = str(p.status)
  if (status && !['paid', 'succeeded'].includes(status)) return 'ignored'
  const paid = whopMoneyCents(p.total, p.currency)
  const d = db()
  return d.transaction(async (tx) => {
    const [r] = await tx
      .select()
      .from(tables.memberCampaignRequests)
      .where(eq(tables.memberCampaignRequests.id, requestId))
      .for('update')
    if (!r || r.kind !== 'self_serve') return 'unknown_request'
    const metaUser = str(meta?.user_id)
    if (metaUser && metaUser !== r.userId) return 'unknown_request'
    if (r.whopPaymentId === paymentId) return 'already_paid'
    const link = `/admin/member-campaigns/${r.id}`
    if (r.status !== 'awaiting_payment' && r.status !== 'draft') {
      await toStaff(tx, {
        title: 'A member campaign was paid twice',
        body: `"${r.title}" was already ${r.status.replace('_', ' ')}. Whop payment ${paymentId} needs a refund in Whop.`,
        link,
      })
      await writeAudit(tx, {
        actorId: null,
        action: 'member_campaign.second_payment',
        entity: 'member_campaign_request',
        entityId: r.id,
        after: { paymentId, paid },
      })
      return 'second_payment'
    }
    if (!paid || paid.currency !== 'usd' || paid.cents !== r.budgetCents) {
      await toStaff(tx, {
        title: 'A member campaign payment did not match',
        body: `"${r.title}" costs ${formatDollars(r.budgetCents)}; Whop payment ${paymentId} was ${paid ? `${centsToDecimal(paid.cents)} ${paid.currency.toUpperCase()}` : 'unreadable'}. It was not marked paid.`,
        link,
      })
      await writeAudit(tx, {
        actorId: null,
        action: 'member_campaign.payment_mismatch',
        entity: 'member_campaign_request',
        entityId: r.id,
        after: { paymentId, paid, budgetCents: r.budgetCents },
      })
      return 'amount_mismatch'
    }
    const paidAt = whopTime(p.paid_at) ?? new Date()
    const updated = await tx
      .update(tables.memberCampaignRequests)
      .set({ status: 'paid', paidAt, whopPaymentId: paymentId, updatedAt: new Date() })
      .where(and(eq(tables.memberCampaignRequests.id, r.id), eq(tables.memberCampaignRequests.status, r.status)))
      .returning({ id: tables.memberCampaignRequests.id })
    if (!updated.length) return 'already_paid'
    await writeAudit(tx, {
      actorId: null,
      action: 'member_campaign.paid',
      entity: 'member_campaign_request',
      entityId: r.id,
      before: { status: r.status },
      after: { status: 'paid', paymentId, amountCents: paid.cents, via: 'whop' },
    })
    await notify(tx, r.userId, 'campaign_event', {
      title: 'We received your campaign budget',
      body: `${formatDollars(r.budgetCents)} for "${r.title}". The team will review it and let you know.`,
      link: `/member/campaigns/${r.id}`,
    })
    await toStaff(tx, {
      title: 'A member campaign is paid and ready to review',
      body: `"${r.title}", ${formatDollars(r.budgetCents)}.`,
      link,
    })
    return 'paid'
  })
}
