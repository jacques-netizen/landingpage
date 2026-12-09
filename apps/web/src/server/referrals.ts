import 'server-only'
import { randomBytes } from 'node:crypto'
import { db, getSettings, tables } from '@mde/db'
import { and, eq, isNull, sql } from 'drizzle-orm'

// Referrals (owner, 2026-12-09: "each creator gets a unique invite link and earns a percentage of the
// earnings of the creators they invite. Lets us track every referral"; chosen: the share is taken from
// the invitee, for their first 90 days). The link is /invite/<code>; it remembers the code in a cookie and
// sign-up records who invited the new account. The money moves at release (packages/money, releaseEarnings).

export const REFERRAL_COOKIE = 'mde_ref'
export const REFERRAL_COOKIE_DAYS = 30
const CODE = /^[a-z0-9]{6,20}$/

/** The creator's invite code, made the first time it is asked for: their username when it fits, else random. */
export async function referralCodeFor(userId: string): Promise<string> {
  const d = db()
  const [u] = await d
    .select({ code: tables.users.referralCode, username: tables.users.username })
    .from(tables.users)
    .where(eq(tables.users.id, userId))
  if (!u) throw new Error('No such user')
  if (u.code) return u.code
  const fromName = (u.username ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  for (const candidate of [fromName, randomBytes(5).toString('hex'), randomBytes(6).toString('hex')]) {
    if (!CODE.test(candidate)) continue
    const [set] = await d
      .update(tables.users)
      .set({ referralCode: candidate })
      .where(
        and(
          eq(tables.users.id, userId),
          isNull(tables.users.referralCode),
          sql`not exists (select 1 from users x where x.referral_code = ${candidate})`,
        ),
      )
      .returning({ code: tables.users.referralCode })
    if (set?.code) return set.code
    const [again] = await d
      .select({ code: tables.users.referralCode })
      .from(tables.users)
      .where(eq(tables.users.id, userId))
    if (again?.code) return again.code
  }
  throw new Error('Could not make an invite code')
}

/** A valid-looking code from a link or cookie, lower-cased; anything else is ignored. */
export function cleanCode(raw: string | null | undefined) {
  const c = (raw ?? '').trim().toLowerCase()
  return CODE.test(c) ? c : null
}

/**
 * At sign-up: records who invited the new account, if the code belongs to someone else. Never changes an
 * account that already has an inviter.
 */
export async function recordReferral(newUserId: string, rawCode: string | null | undefined) {
  const code = cleanCode(rawCode)
  if (!code) return false
  const d = db()
  const [inviter] = await d
    .select({ id: tables.users.id, status: tables.users.status })
    .from(tables.users)
    .where(eq(tables.users.referralCode, code))
  if (!inviter || inviter.id === newUserId || inviter.status !== 'active') return false
  const [set] = await d
    .update(tables.users)
    .set({ referredBy: inviter.id, referredAt: new Date() })
    .where(and(eq(tables.users.id, newUserId), isNull(tables.users.referredBy)))
    .returning({ id: tables.users.id })
  return !!set
}

export type ReferralSummary = {
  code: string
  invited: number
  earnedCents: number
  invitedBy: { username: string | null; email: string } | null
  sharePercent: string
  days: number
  inWindowUntil: Date | null
}

/** What the creator sees on their profile, and staff on the clipper's page. */
export async function referralSummary(userId: string): Promise<ReferralSummary> {
  const d = db()
  const code = await referralCodeFor(userId)
  const s = await getSettings(d)
  const [row] = await d.execute<{ invited: string; earned: string }>(sql`
    select (select count(*) from users where referred_by = ${userId})::bigint as invited,
      coalesce((select sum(e.amount_cents) from ledger_transactions t
        join ledger_entries e on e.transaction_id = t.id
        join ledger_accounts a on a.id = e.account_id
        where t.kind = 'referral_share' and a.kind = 'creator_available' and a.owner_id = ${userId}
          and e.amount_cents > 0), 0)::bigint as earned`)
  const [me] = await d
    .select({ by: tables.users.referredBy, at: tables.users.referredAt })
    .from(tables.users)
    .where(eq(tables.users.id, userId))
  let invitedBy: ReferralSummary['invitedBy'] = null
  if (me?.by) {
    const [b] = await d
      .select({ username: tables.users.username, email: tables.users.email })
      .from(tables.users)
      .where(eq(tables.users.id, me.by))
    if (b) invitedBy = b
  }
  return {
    code,
    invited: Number(row?.invited ?? 0),
    earnedCents: Number(row?.earned ?? 0),
    invitedBy,
    sharePercent: (s.referral_bps / 100).toString(),
    days: s.referral_days,
    inWindowUntil: me?.at ? new Date(me.at.getTime() + s.referral_days * 86_400_000) : null,
  }
}

/** Everyone a creator invited, for staff. */
export async function invitees(userId: string) {
  return db()
    .select({
      id: tables.users.id,
      username: tables.users.username,
      email: tables.users.email,
      at: tables.users.referredAt,
    })
    .from(tables.users)
    .where(eq(tables.users.referredBy, userId))
    .orderBy(sql`${tables.users.referredAt} desc`)
    .limit(200)
}
