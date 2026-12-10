import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { tables, writeAudit, type DbOrTx } from '@mde/db'
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { PartnerKey } from './keys'

// Creator integration (owner, 2026-12-10). A partner app (EAT) builds the creator screens: sign-up, the
// campaign page, submitting links and the earnings screen. MDE runs tracking, review, earnings, payouts and
// the client report. An integration key acts only for the creators it signed up, found by the partner's
// own id for them. This file holds who those creators are, what each object looks like through the API,
// and the events that tell the partner what changed. The actions themselves (joining, submitting,
// withdrawing) reuse the same code as the MDE site, in apps/web.

export class IntegrationError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}

const USERNAME = /^[a-z0-9][a-z0-9._]{2,19}$/
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/
const EXTERNAL_ID = /^[A-Za-z0-9._:-]{1,128}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const CODE = /^[a-z0-9]{6,20}$/
const iso = (v: Date | string | null | undefined) => (v ? new Date(v).toISOString() : null)
const n = (v: unknown) => Number(v ?? 0)
const list = (xs: readonly string[]) =>
  sql.join(
    xs.map((x) => sql`${x}`),
    sql`, `,
  )

export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

// ---------- Creators ----------

export type ApiCreator = {
  id: string
  object: 'creator'
  external_id: string
  username: string | null
  email: string
  status: 'active' | 'suspended' | 'closed'
  invite_code: string | null
  referred_by: string | null
  payout_method: { provider: string; status: 'pending' | 'verified' } | null
  created_at: string
}

type CreatorRow = {
  id: string
  external_id: string
  username: string | null
  email: string
  status: string
  referral_code: string | null
  referred_by: string | null
  payout_provider: string | null
  payout_status: string | null
  created_at: Date | string
}

const creatorSelect = (key: PartnerKey) => sql`
  select u.id, ic.external_id, u.username, u.email, u.status, u.referral_code, r.user_id as referred_by,
    p.payout_provider, p.payout_status, ic.created_at
  from integration_creators ic
  join users u on u.id = ic.user_id
  left join creator_profiles p on p.user_id = u.id
  left join integration_creators r on r.user_id = u.referred_by and r.key_id = ic.key_id
  where ic.key_id = ${key.id}`

const toCreator = (r: CreatorRow): ApiCreator => ({
  id: r.id,
  object: 'creator',
  external_id: r.external_id,
  username: r.username,
  email: r.email,
  status: r.status as ApiCreator['status'],
  invite_code: r.referral_code,
  // Only shown when the inviter is one of this partner's creators: never another app's creator id.
  referred_by: r.referred_by,
  payout_method: r.payout_provider
    ? { provider: r.payout_provider, status: r.payout_status === 'verified' ? 'verified' : 'pending' }
    : null,
  created_at: iso(r.created_at)!,
})

/** One of the key's creators by our id or the partner's external id, or null. */
export async function getCreator(db: DbOrTx, key: PartnerKey, id: string): Promise<ApiCreator | null> {
  const by = isUuid(id) ? sql`and u.id = ${id}` : sql`and ic.external_id = ${id}`
  const [row] = await db.execute<CreatorRow>(sql`${creatorSelect(key)} ${by}`)
  return row ? toCreator(row) : null
}

/** The creator's user id when they belong to this key; throws not_found otherwise. */
export async function creatorIdFor(db: DbOrTx, key: PartnerKey, id: unknown): Promise<string> {
  if (typeof id !== 'string' || !id) throw new IntegrationError('invalid_request', 'Give creator_id.')
  const c = await getCreator(db, key, id)
  if (!c) throw new IntegrationError('not_found', 'No such creator for this key.', 404)
  return c.id
}

export async function listCreators(db: DbOrTx, key: PartnerKey, limit = 100, after: string | null = null) {
  const cursor = after && isUuid(after) ? sql`and u.id > ${after}` : sql``
  const rows = await db.execute<CreatorRow>(sql`${creatorSelect(key)} ${cursor} order by u.id limit ${limit + 1}`)
  const data = rows.slice(0, limit).map(toCreator)
  return {
    object: 'list' as const,
    data,
    has_more: rows.length > limit,
    next_cursor: rows.length > limit ? data.at(-1)!.id : null,
  }
}

function cleanUsername(raw: unknown) {
  const u = String(raw ?? '')
    .trim()
    .replace(/^@/, '')
    .toLowerCase()
  if (!USERNAME.test(u))
    throw new IntegrationError(
      'invalid_username',
      'username must be 3 to 20 lowercase letters, numbers, dots or underscores.',
    )
  return u
}

function cleanEmail(raw: unknown) {
  const e = String(raw ?? '')
    .trim()
    .toLowerCase()
  if (!EMAIL.test(e) || e.length > 254)
    throw new IntegrationError('invalid_email', 'email is not a valid email address.')
  return e
}

async function setInviteCode(db: DbOrTx, userId: string, username: string) {
  const fromName = username.replace(/[^a-z0-9]/g, '')
  for (const candidate of [fromName, randomBytes(5).toString('hex'), randomBytes(6).toString('hex')]) {
    if (!CODE.test(candidate)) continue
    const [set] = await db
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
    if (set?.code) return
  }
}

/**
 * Sign a creator up for the partner. The same external id twice gives back the creator already made.
 * The creator never signs in to MDE: they have no password, and everything goes through the partner.
 */
export async function createCreator(
  db: DbOrTx,
  key: PartnerKey,
  input: {
    external_id?: unknown
    username?: unknown
    email?: unknown
    terms_accepted?: unknown
    invite_code?: unknown
  },
  now = new Date(),
): Promise<{ creator: ApiCreator; created: boolean }> {
  const externalId = String(input.external_id ?? '')
  if (!EXTERNAL_ID.test(externalId))
    throw new IntegrationError(
      'invalid_external_id',
      'external_id must be 1 to 128 letters, numbers, dots, dashes, colons or underscores.',
    )
  const existing = await getCreator(db, key, externalId)
  if (existing) return { creator: existing, created: false }
  if (input.terms_accepted !== true)
    throw new IntegrationError('terms_not_accepted', 'The creator must accept the terms: send terms_accepted: true.')
  const username = cleanUsername(input.username)
  const email = cleanEmail(input.email)
  const inviteCode = typeof input.invite_code === 'string' ? input.invite_code.trim().toLowerCase() : ''

  const id = await db.transaction(async (tx) => {
    const [clash] = await tx.execute<{ email: boolean }>(
      sql`select email = ${email} as email from users where email = ${email} or username = ${username} limit 1`,
    )
    if (clash)
      throw clash.email
        ? new IntegrationError('email_taken', 'An account already uses this email.', 409)
        : new IntegrationError('username_taken', 'This username is taken.', 409)
    let referredBy: string | null = null
    if (inviteCode && CODE.test(inviteCode)) {
      const [inviter] = await tx
        .select({ id: tables.users.id })
        .from(tables.users)
        .where(and(eq(tables.users.referralCode, inviteCode), eq(tables.users.status, 'active')))
      referredBy = inviter?.id ?? null
    }
    const [u] = await tx
      .insert(tables.users)
      .values({
        email,
        username,
        termsAcceptedAt: now,
        referredBy,
        referredAt: referredBy ? now : null,
      })
      .returning({ id: tables.users.id })
    await tx.insert(tables.creatorProfiles).values({ userId: u!.id }).onConflictDoNothing()
    await tx.insert(tables.integrationCreators).values({ keyId: key.id, externalId, userId: u!.id })
    await writeAudit(tx, {
      actorId: null,
      action: 'integration.creator_create',
      entity: 'user',
      entityId: u!.id,
      after: { partner: key.partner, keyPrefix: key.prefix, externalId, referredBy },
    })
    return u!.id
  })
  await setInviteCode(db, id, username)
  return { creator: (await getCreator(db, key, id))!, created: true }
}

/** Change a creator's username or email. */
export async function updateCreator(
  db: DbOrTx,
  key: PartnerKey,
  id: string,
  input: { username?: unknown; email?: unknown },
) {
  const userId = await creatorIdFor(db, key, id)
  const set: { username?: string; email?: string; updatedAt: Date } = { updatedAt: new Date() }
  if (input.username !== undefined) set.username = cleanUsername(input.username)
  if (input.email !== undefined) set.email = cleanEmail(input.email)
  if (set.username || set.email) {
    const [clash] = await db.execute<{ email: boolean }>(sql`
      select email = ${set.email ?? ''} as email from users
      where id <> ${userId} and (email = ${set.email ?? ''} or username = ${set.username ?? ''}) limit 1`)
    if (clash)
      throw clash.email
        ? new IntegrationError('email_taken', 'An account already uses this email.', 409)
        : new IntegrationError('username_taken', 'This username is taken.', 409)
    await db.update(tables.users).set(set).where(eq(tables.users.id, userId))
  }
  return (await getCreator(db, key, userId))!
}

// ---------- Campaigns ----------

export type ApiCreatorCampaign = {
  id: string
  object: 'campaign'
  title: string
  type: string
  status: 'live' | 'closing' | 'closed'
  brief_markdown: string | null
  cover_url: string | null
  platforms: string[]
  rate_cents_per_1000: number
  budget_cents: number
  budget_left_cents: number
  limits: {
    min_views_to_earn: number
    cap_per_post_cents: number | null
    cap_per_creator_cents: number | null
    max_posts_per_account: number | null
  }
  requirements: {
    min_followers: number | null
    min_account_age_days: number | null
    min_duration_seconds: number | null
    required_hashtags: string[]
    require_ad_disclosure: boolean
    languages: string[]
    allowed_regions: string[]
    blocked_regions: string[]
  }
  assets: { label: string; url: string }[]
  example_posts: string[]
  rules: { version: string; markdown: string } | null
  starts_at: string | null
  ends_at: string | null
  updated_at: string
}

type CampaignRow = typeof tables.campaigns.$inferSelect

/** Campaigns a creator may see: public, not deleted, live or after; demo campaigns for a sandbox key. */
function campaignScope(key: PartnerKey) {
  return sql`c.deleted_at is null and c.visibility = 'public' and c.status in ('live', 'closing', 'closed')
    and c.demo = ${key.mode === 'sandbox'} ${clientsOnly(key)}`
}

/** An integration key shows only its partner's own campaigns: those of the clients chosen on the key. */
function clientsOnly(key: PartnerKey) {
  if (!key.clientIds?.length) return key.kind === 'integration' ? sql`and false` : sql``
  return sql`and c.client_id in (${sql.join(
    key.clientIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  )})`
}

async function toCampaigns(db: DbOrTx, base: string, rows: CampaignRow[]): Promise<ApiCreatorCampaign[]> {
  if (!rows.length) return []
  const ids = rows.map((r) => r.id)
  const left = await db.execute<{ id: string; left_cents: string; funded: boolean }>(sql`
    select c.id,
      coalesce((select sum(e.amount_cents) from ledger_entries e join ledger_accounts a on a.id = e.account_id
                where a.kind = 'campaign_budget' and a.owner_id = c.id), 0) as left_cents,
      exists(select 1 from ledger_transactions t where t.kind = 'campaign_funded' and t.campaign_id = c.id) as funded
    from campaigns c where c.id in (${list(ids)})`)
  const byId = new Map(left.map((r) => [r.id, r]))
  const termIds = rows.map((r) => r.currentTermsVersionId).filter((x): x is string => !!x)
  const terms = termIds.length
    ? await db.select().from(tables.termsVersions).where(inArray(tables.termsVersions.id, termIds))
    : []
  const termsById = new Map(terms.map((t) => [t.id, t]))
  const abs = (u: string | null) => {
    if (!u) return null
    try {
      return new URL(u, base || undefined).toString()
    } catch {
      return u
    }
  }
  return rows.map((c) => {
    const l = byId.get(c.id)
    const t = c.currentTermsVersionId ? termsById.get(c.currentTermsVersionId) : undefined
    // What a creator can still earn: the budget left, held under the max spend when one is set.
    const budgetLeft = l?.funded ? Math.max(0, n(l.left_cents)) : c.budgetCents
    return {
      id: c.id,
      object: 'campaign' as const,
      title: c.title,
      type: c.type,
      status: c.status as ApiCreatorCampaign['status'],
      brief_markdown: c.briefMarkdown,
      cover_url: abs(c.coverImageUrl),
      platforms: c.platforms,
      rate_cents_per_1000: c.rateCentsPer1000,
      budget_cents: c.budgetCents,
      budget_left_cents: budgetLeft,
      limits: {
        min_views_to_earn: c.minViewsToEarn,
        cap_per_post_cents: c.capPerPostCents,
        cap_per_creator_cents: c.capPerCreatorCents,
        max_posts_per_account: c.maxPostsPerAccount,
      },
      requirements: {
        min_followers: c.minFollowers,
        min_account_age_days: c.minAccountAgeDays,
        min_duration_seconds: c.minDurationSeconds,
        required_hashtags: c.requiredHashtags ?? [],
        require_ad_disclosure: c.requireAdDisclosure,
        languages: c.languages ?? [],
        allowed_regions: c.allowedRegions ?? [],
        blocked_regions: c.blockedRegions ?? [],
      },
      assets: c.assets,
      example_posts: c.examplePosts,
      rules: t ? { version: t.id, markdown: t.bodyMarkdown } : null,
      starts_at: iso(c.startAt),
      ends_at: iso(c.endAt),
      updated_at: iso(c.updatedAt)!,
    }
  })
}

export async function listCreatorCampaigns(db: DbOrTx, key: PartnerKey, base: string, status?: string | null) {
  const only = status && ['live', 'closing', 'closed'].includes(status) ? sql`and c.status = ${status}` : sql``
  const ids = await db.execute<{ id: string }>(
    sql`select c.id from campaigns c where ${campaignScope(key)} ${only} order by c.created_at desc limit 200`,
  )
  if (!ids.length) return []
  const rows = await db
    .select()
    .from(tables.campaigns)
    .where(
      inArray(
        tables.campaigns.id,
        ids.map((r) => r.id),
      ),
    )
  const order = new Map(ids.map((r, i) => [r.id, i]))
  rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!)
  return toCampaigns(db, base, rows)
}

export async function getCreatorCampaign(db: DbOrTx, key: PartnerKey, base: string, id: string) {
  if (!isUuid(id)) return null
  const [ok] = await db.execute(sql`select 1 from campaigns c where c.id = ${id} and ${campaignScope(key)}`)
  if (!ok) return null
  const rows = await db.select().from(tables.campaigns).where(eq(tables.campaigns.id, id))
  return (await toCampaigns(db, base, rows))[0] ?? null
}

/** Record which rules version the creator accepted when joining. */
export async function recordJoinTerms(
  db: DbOrTx,
  campaignId: string,
  creatorId: string,
  termsVersionId: string | null,
) {
  await db
    .update(tables.campaignMembers)
    .set({ termsVersionId, updatedAt: new Date() })
    .where(and(eq(tables.campaignMembers.campaignId, campaignId), eq(tables.campaignMembers.creatorId, creatorId)))
}

// ---------- Accounts ----------

export type ApiAccount = {
  id: string
  object: 'account'
  creator_id: string
  platform: string
  handle: string
  status: string
  bio_code: string | null
  bio_code_expires_at: string | null
  followers: number | null
  verified_at: string | null
}

export const toAccount = (a: typeof tables.linkedAccounts.$inferSelect): ApiAccount => ({
  id: a.id,
  object: 'account',
  creator_id: a.creatorId,
  platform: a.platform,
  handle: a.handle,
  status: a.status,
  // The code is shown only while it is still needed.
  bio_code: a.status === 'verified' ? null : a.verificationCode,
  bio_code_expires_at: a.status === 'verified' ? null : iso(a.verificationExpiresAt),
  followers: a.followers,
  verified_at: iso(a.verifiedAt),
})

export async function listAccounts(db: DbOrTx, creatorIds: string[]) {
  if (!creatorIds.length) return []
  const rows = await db
    .select()
    .from(tables.linkedAccounts)
    .where(and(inArray(tables.linkedAccounts.creatorId, creatorIds), sql`${tables.linkedAccounts.status} <> 'removed'`))
  return rows.map(toAccount)
}

// ---------- Submissions ----------

export type ApiSubmission = {
  id: string
  object: 'submission'
  creator_id: string
  campaign_id: string
  account_id: string | null
  platform: string
  url: string
  status: string
  reason: { code: string; message: string | null } | null
  live_on_platform: boolean
  stats: { views: number; counted_views: number; likes: number | null; comments: number | null; shares: number | null }
  earned_cents: number
  appeal: { status: string; reply: string | null } | null
  submitted_at: string
  last_checked_at: string | null
}

type SubmissionRow = {
  id: string
  creator_id: string
  campaign_id: string
  linked_account_id: string | null
  platform: string
  post_url: string
  state: string
  reason_code: string | null
  reason_message: string | null
  missing_since: Date | string | null
  latest_views: string
  counted_views: string
  likes: string | null
  comments: string | null
  shares: string | null
  earned_cents: string
  appeal_status: string | null
  appeal_reply: string | null
  submitted_at: Date | string
  last_checked_at: Date | string | null
}

const submissionSelect = sql`
  select s.id, s.creator_id, s.campaign_id, s.linked_account_id, s.platform, s.post_url, s.state, s.reason_code,
    rc.creator_message as reason_message, s.missing_since, s.latest_views, s.counted_views, s.earned_cents,
    s.submitted_at, v.taken_at as last_checked_at, v.likes, v.comments, v.shares, ap.status as appeal_status, ap.reply as appeal_reply
  from submissions s
  left join reason_codes rc on rc.code = s.reason_code
  left join lateral (select x.taken_at, x.likes, x.comments, x.shares from view_snapshots x where x.submission_id = s.id
    order by x.taken_at desc limit 1) v on true
  left join lateral (select a.status, a.reply from appeals a where a.submission_id = s.id
    order by a.created_at desc limit 1) ap on true`

const toSubmission = (r: SubmissionRow): ApiSubmission => ({
  id: r.id,
  object: 'submission',
  creator_id: r.creator_id,
  campaign_id: r.campaign_id,
  account_id: r.linked_account_id,
  platform: r.platform,
  url: r.post_url,
  status: r.state,
  reason: r.reason_code ? { code: r.reason_code, message: r.reason_code === 'other' ? null : r.reason_message } : null,
  live_on_platform: !r.missing_since,
  stats: {
    views: n(r.latest_views),
    counted_views: n(r.counted_views),
    likes: r.likes === null ? null : n(r.likes),
    comments: r.comments === null ? null : n(r.comments),
    shares: r.shares === null ? null : n(r.shares),
  },
  earned_cents: n(r.earned_cents),
  appeal: r.appeal_status ? { status: r.appeal_status, reply: r.appeal_reply } : null,
  submitted_at: iso(r.submitted_at)!,
  last_checked_at: iso(r.last_checked_at),
})

export async function getSubmission(db: DbOrTx, creatorIds: string[] | null, id: string) {
  if (!isUuid(id)) return null
  const mine = creatorIds ? sql`and s.creator_id in (${list(creatorIds.length ? creatorIds : [randomUUID()])})` : sql``
  const [r] = await db.execute<SubmissionRow>(sql`${submissionSelect} where s.id = ${id} ${mine}`)
  return r ? toSubmission(r) : null
}

export async function listSubmissions(db: DbOrTx, creatorIds: string[], campaignId?: string | null) {
  if (!creatorIds.length) return []
  const camp = campaignId && isUuid(campaignId) ? sql`and s.campaign_id = ${campaignId}` : sql``
  const rows = await db.execute<SubmissionRow>(
    sql`${submissionSelect} where s.creator_id in (${list(creatorIds)}) ${camp} order by s.submitted_at desc limit 1000`,
  )
  return rows.map(toSubmission)
}

/** The key's creator that owns a submission, or null. */
export async function submissionOwner(db: DbOrTx, key: PartnerKey, submissionId: string) {
  if (!isUuid(submissionId)) return null
  const [r] = await db.execute<{ creator_id: string }>(sql`
    select s.creator_id from submissions s join integration_creators ic on ic.user_id = s.creator_id
    where s.id = ${submissionId} and ic.key_id = ${key.id}`)
  return r?.creator_id ?? null
}

// ---------- Earnings and withdrawals ----------

export type ApiEarnings = {
  object: 'earnings'
  creator_id: string
  currency: 'usd'
  pending_cents: number
  available_cents: number
  in_withdrawal_cents: number
  paid_out_cents: number
  total_earned_cents: number
}

export async function earningsFor(db: DbOrTx, creatorIds: string[]): Promise<ApiEarnings[]> {
  if (!creatorIds.length) return []
  const rows = await db.execute<{
    id: string
    pending: string
    available: string
    in_withdrawal: string
    paid: string
  }>(sql`
    select u.id,
      coalesce((select sum(e.amount_cents) from ledger_entries e join ledger_accounts a on a.id = e.account_id
                where a.kind = 'creator_pending' and a.owner_id = u.id), 0) as pending,
      coalesce((select sum(e.amount_cents) from ledger_entries e join ledger_accounts a on a.id = e.account_id
                where a.kind = 'creator_available' and a.owner_id = u.id), 0) as available,
      coalesce((select sum(w.amount_cents) from withdrawals w where w.creator_id = u.id
                and w.status in ('requested', 'approved', 'in_batch', 'sent')), 0) as in_withdrawal,
      coalesce((select sum(w.amount_cents) from withdrawals w where w.creator_id = u.id and w.status = 'paid'), 0) as paid
    from users u where u.id in (${list(creatorIds)})`)
  return rows.map((r) => ({
    object: 'earnings' as const,
    creator_id: r.id,
    currency: 'usd' as const,
    pending_cents: n(r.pending),
    available_cents: n(r.available),
    in_withdrawal_cents: n(r.in_withdrawal),
    paid_out_cents: n(r.paid),
    total_earned_cents: n(r.pending) + n(r.available) + n(r.in_withdrawal) + n(r.paid),
  }))
}

export type ApiWithdrawal = {
  id: string
  object: 'withdrawal'
  creator_id: string
  currency: 'usd'
  amount_cents: number
  fee_cents: number
  net_cents: number
  status: string
  failure_reason: string | null
  requested_at: string
  updated_at: string
}

export const toWithdrawal = (w: typeof tables.withdrawals.$inferSelect): ApiWithdrawal => ({
  id: w.id,
  object: 'withdrawal',
  creator_id: w.creatorId,
  currency: 'usd',
  amount_cents: w.amountCents,
  fee_cents: w.feeCents,
  net_cents: w.netCents,
  // "rejected" and "failed" both mean the money went back to the creator's available balance.
  status: w.status === 'rejected' ? 'cancelled' : w.status,
  failure_reason: w.failureReason,
  requested_at: iso(w.createdAt)!,
  updated_at: iso(w.updatedAt)!,
})

export async function listWithdrawals(db: DbOrTx, creatorIds: string[]) {
  if (!creatorIds.length) return []
  const rows = await db
    .select()
    .from(tables.withdrawals)
    .where(inArray(tables.withdrawals.creatorId, creatorIds))
    .orderBy(sql`${tables.withdrawals.createdAt} desc`)
    .limit(500)
  return rows.map(toWithdrawal)
}

// ---------- Events ----------

export const INTEGRATION_EVENTS = tables.INTEGRATION_EVENTS
type IntegrationEvent = (typeof INTEGRATION_EVENTS)[number]

const hashOf = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 32)

/**
 * Look at every integration key's creators and the campaigns they can see, and send an event for each
 * object that changed since the key was last told. Comparing what was sent with what is there now means
 * nothing in the review, tracking or money code has to remember to send anything.
 */
export async function queueIntegrationEvents(db: DbOrTx, base: string, now = new Date()) {
  const keys = await db
    .select()
    .from(tables.partnerKeys)
    .where(and(eq(tables.partnerKeys.kind, 'integration'), isNull(tables.partnerKeys.revokedAt)))
  let queued = 0
  let changed = 0
  for (const key of keys) {
    const hooks = await db
      .select()
      .from(tables.partnerWebhooks)
      .where(and(eq(tables.partnerWebhooks.keyId, key.id), isNull(tables.partnerWebhooks.disabledAt)))
    if (!hooks.length) continue
    const links = await db
      .select({ userId: tables.integrationCreators.userId })
      .from(tables.integrationCreators)
      .where(eq(tables.integrationCreators.keyId, key.id))
    const ids = links.map((l) => l.userId)

    const objects: { type: IntegrationEvent; object: string; id: string; data: unknown; hashed: unknown }[] = []
    for (const c of await listCreatorCampaigns(db, key, base))
      objects.push({
        type: 'campaign.updated',
        object: 'campaign',
        id: c.id,
        data: c,
        hashed: { ...c, budget_left_cents: null, updated_at: null },
      })
    for (const id of ids) {
      const c = await getCreator(db, key, id)
      if (c) objects.push({ type: 'creator.updated', object: 'creator', id, data: c, hashed: c })
    }
    for (const a of await listAccounts(db, ids))
      objects.push({ type: 'account.updated', object: 'account', id: a.id, data: a, hashed: a })
    for (const s of await listSubmissions(db, ids)) {
      objects.push({
        type: 'submission.status_changed',
        object: 'submission.status',
        id: s.id,
        data: s,
        hashed: [s.status, s.reason, s.appeal, s.live_on_platform],
      })
      objects.push({
        type: 'submission.views_updated',
        object: 'submission.views',
        id: s.id,
        data: s,
        hashed: [s.stats, s.earned_cents],
      })
    }
    for (const e of await earningsFor(db, ids))
      objects.push({ type: 'earnings.updated', object: 'earnings', id: e.creator_id, data: e, hashed: e })
    for (const w of await listWithdrawals(db, ids))
      objects.push({
        type: 'withdrawal.updated',
        object: 'withdrawal',
        id: w.id,
        data: w,
        hashed: [w.status, w.failure_reason],
      })

    const seen = await db
      .select()
      .from(tables.integrationSnapshots)
      .where(eq(tables.integrationSnapshots.keyId, key.id))
    const was = new Map(seen.map((s) => [`${s.object}:${s.objectId}`, s.hash]))
    for (const o of objects) {
      const h = hashOf(o.hashed)
      if (was.get(`${o.object}:${o.id}`) === h) continue
      changed++
      const eventId = `evt_${randomBytes(12).toString('hex')}`
      const payload = {
        id: eventId,
        object: 'event',
        type: o.type,
        created_at: now.toISOString(),
        livemode: key.mode === 'live',
        data: o.data,
      }
      await db.transaction(async (tx) => {
        for (const hook of hooks) {
          if (!hook.events.includes(o.type)) continue
          const rows = await tx
            .insert(tables.webhookDeliveries)
            .values({ webhookId: hook.id, eventId, event: o.type, payload, nextAttemptAt: now })
            .onConflictDoNothing()
            .returning({ id: tables.webhookDeliveries.id })
          queued += rows.length
        }
        await tx
          .insert(tables.integrationSnapshots)
          .values({ keyId: key.id, object: o.object, objectId: o.id, hash: h })
          .onConflictDoUpdate({
            target: [
              tables.integrationSnapshots.keyId,
              tables.integrationSnapshots.object,
              tables.integrationSnapshots.objectId,
            ],
            set: { hash: h, updatedAt: now },
          })
      })
    }
  }
  return { integrationChanged: changed, integrationQueued: queued }
}

// ---------- Idempotency ----------

/** The stored answer for a retried write, or null. A key reused for a different request is refused. */
export async function idempotentAnswer(db: DbOrTx, key: PartnerKey, idemKey: string, request: string) {
  const [row] = await db
    .select()
    .from(tables.apiIdempotency)
    .where(and(eq(tables.apiIdempotency.keyId, key.id), eq(tables.apiIdempotency.idempotencyKey, idemKey)))
  if (!row) return null
  if (row.request !== request)
    throw new IntegrationError(
      'idempotency_key_reused',
      'This Idempotency-Key was already used for a different request.',
      409,
    )
  return { status: row.status, body: row.body }
}

export async function saveIdempotentAnswer(
  db: DbOrTx,
  key: PartnerKey,
  idemKey: string,
  request: string,
  status: number,
  body: unknown,
) {
  await db
    .insert(tables.apiIdempotency)
    .values({ keyId: key.id, idempotencyKey: idemKey, request, status, body: body as object })
    .onConflictDoNothing()
}
