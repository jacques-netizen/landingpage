import 'server-only'
import { createClient, createDraft, TEMPLATES, type CampaignForm } from '@mde/campaigns'
import { getSettings, notify, tables, writeAudit, type Db, type DbOrTx } from '@mde/db'
import { formatDollars } from '@mde/money/dollars'
import { splitMemberBudget } from '@mde/money/member-split'
import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { PLATFORM_LABELS, type Platform } from '@/member/campaign-requests'

// Member campaigns (owner, 2026-12-06). A member sets up a campaign and pays its budget; the platform fee
// (a setting, frozen on the request) comes off it and the rest is the clipper budget. Staff approve or
// reject a paid request. Approving creates a client for the member (or reuses theirs) and a DRAFT
// campaign through the campaigns service, with the clipper budget. It does not move any money: the
// existing engine takes its fee on top of a budget (service_fee_taken, rounded half up), while a member's
// fee comes off what they paid (rounded down), and the engine has no operation for that. Staff record the
// funding the normal way, finish the campaign in the builder and publish it. Large (done-for-you)
// requests are applications only: staff get in touch.

export class MemberCampaignError extends Error {}

type Request = typeof tables.memberCampaignRequests.$inferSelect
const R = tables.memberCampaignRequests

// ---------- Member side ----------

export async function listMyRequests(d: DbOrTx, userId: string) {
  return d.select().from(R).where(eq(R.userId, userId)).orderBy(desc(R.createdAt)).limit(200)
}

export async function getMyRequest(d: DbOrTx, userId: string, id: string) {
  const [r] = await d
    .select()
    .from(R)
    .where(and(eq(R.id, id), eq(R.userId, userId)))
  return r ?? null
}

/** A self-serve campaign, waiting for payment, with the fee and split frozen from today's settings. */
export async function createSelfServeRequest(
  d: Db,
  userId: string,
  f: {
    title: string
    brief: string
    contentUrl: string
    platforms: Platform[]
    budgetCents: number
    rateCentsPer1000: number | null
  },
) {
  return d.transaction(async (tx) => {
    const s = await getSettings(tx)
    const split = splitMemberBudget(f.budgetCents, s.member_campaign_fee_bps, s.member_campaign_min_cents)
    const [r] = await tx
      .insert(R)
      .values({
        userId,
        kind: 'self_serve',
        status: 'awaiting_payment',
        title: f.title,
        brief: f.brief,
        contentUrl: f.contentUrl,
        platforms: f.platforms,
        budgetCents: f.budgetCents,
        feeBps: s.member_campaign_fee_bps,
        feeCents: split.feeCents,
        creatorBudgetCents: split.creatorBudgetCents,
        rateCentsPer1000: f.rateCentsPer1000,
      })
      .returning()
    await writeAudit(tx, {
      actorId: userId,
      action: 'member_campaign.create',
      entity: 'member_campaign_request',
      entityId: r!.id,
      after: { budgetCents: r!.budgetCents, feeBps: r!.feeBps, feeCents: r!.feeCents },
    })
    return r!
  })
}

async function toStaff(tx: DbOrTx, n: { title: string; body: string; link: string }) {
  const staff = await tx
    .selectDistinct({ id: tables.staffRoles.userId })
    .from(tables.staffRoles)
    .where(inArray(tables.staffRoles.role, ['admin', 'finance']))
  for (const { id } of staff) await notify(tx, id, 'campaign_event', n)
}

/** A done-for-you application. Admin and finance staff are told in the app and by email. */
export async function createLargeApplication(
  d: Db,
  userId: string,
  f: { company: string; goal: string; budgetRange: string; contact: string; link: string },
) {
  return d.transaction(async (tx) => {
    const [r] = await tx
      .insert(R)
      .values({
        userId,
        kind: 'large',
        status: 'submitted',
        title: f.company,
        company: f.company,
        goal: f.goal,
        // The budget range is free text; it is kept in the brief column.
        brief: f.budgetRange,
        phone: f.contact,
        contentUrl: f.link || null,
      })
      .returning()
    await writeAudit(tx, {
      actorId: userId,
      action: 'member_campaign.apply',
      entity: 'member_campaign_request',
      entityId: r!.id,
      after: { company: f.company },
    })
    await toStaff(tx, {
      title: 'New done-for-you application',
      body: `${f.company}. Budget: ${f.budgetRange}. Get in touch with them.`,
      link: `/admin/member-campaigns/${r!.id}`,
    })
    return r!
  })
}

/** Approved requests whose campaign has gone live show Live, and the member is told once. */
export async function syncLive(d: Db, userId?: string) {
  const rows = await d.transaction(async (tx) => {
    const updated = await tx.execute<{ id: string; user_id: string; title: string }>(sql`
      update member_campaign_requests r set status = 'live', updated_at = now()
      from campaigns c
      where c.id = r.campaign_id and r.status = 'approved' and c.status in ('live','closing','closed')
        ${userId ? sql`and r.user_id = ${userId}` : sql``}
      returning r.id, r.user_id, r.title`)
    for (const r of updated) {
      await writeAudit(tx, {
        actorId: null,
        action: 'member_campaign.live',
        entity: 'member_campaign_request',
        entityId: r.id,
        before: { status: 'approved' },
        after: { status: 'live' },
      })
      await notify(tx, r.user_id, 'campaign_event', {
        title: 'Your campaign is live',
        body: `"${r.title}" is live. Clippers can join it now.`,
        link: `/member/campaigns/${r.id}`,
      })
    }
    return updated
  })
  return rows.length
}

const HISTORY: Record<string, string> = {
  'member_campaign.create': 'Campaign set up',
  'member_campaign.apply': 'Application sent',
  'member_campaign.paid': 'Payment received',
  'member_campaign.approve': 'Approved by the team',
  'member_campaign.reject': 'Not approved',
  'member_campaign.refund': 'Refunded',
  'member_campaign.live': 'Campaign went live',
  'member_campaign.contacted': 'The team contacted you',
}

/** What happened to a request, oldest first, in plain words. Staff see the extra rows too. */
export async function requestHistory(d: DbOrTx, id: string, forStaff = false) {
  const rows = await d
    .select({
      action: tables.auditLog.action,
      at: tables.auditLog.createdAt,
      after: tables.auditLog.after,
      actorId: tables.auditLog.actorId,
    })
    .from(tables.auditLog)
    .where(and(eq(tables.auditLog.entity, 'member_campaign_request'), eq(tables.auditLog.entityId, id)))
    .orderBy(asc(tables.auditLog.createdAt), asc(tables.auditLog.id))
  const staffOnly: Record<string, string> = {
    'member_campaign.payment_mismatch': 'Whop payment did not match the budget (not marked paid)',
    'member_campaign.second_payment': 'A second Whop payment arrived (refund it in Whop)',
  }
  return rows
    .map((r) => ({
      label: HISTORY[r.action] ?? (forStaff ? staffOnly[r.action] : undefined),
      at: r.at,
      detail: forStaff ? (r.after as Record<string, unknown> | null) : null,
    }))
    .filter((r): r is { label: string; at: Date; detail: Record<string, unknown> | null } => !!r.label)
}

/** The newest published client report for a campaign, if staff have published one. */
export async function publishedReportPath(d: DbOrTx, campaignId: string) {
  const [r] = await d
    .select({ slug: tables.campaignReports.slug })
    .from(tables.campaignReports)
    .where(and(eq(tables.campaignReports.campaignId, campaignId), eq(tables.campaignReports.status, 'published')))
    .orderBy(desc(tables.campaignReports.publishedAt))
    .limit(1)
  return r ? `/reports/${r.slug}` : null
}

// ---------- Staff side ----------

export const QUEUE_FILTERS = {
  review: ['paid'],
  waiting: ['awaiting_payment', 'draft'],
  applications: ['submitted'],
  done: ['approved', 'live', 'rejected', 'refunded', 'contacted'],
} as const
export type QueueFilter = keyof typeof QUEUE_FILTERS

export async function listQueue(d: DbOrTx, filter: QueueFilter) {
  return d
    .select({ r: R, email: tables.users.email, name: tables.users.name })
    .from(R)
    .innerJoin(tables.users, eq(tables.users.id, R.userId))
    .where(inArray(R.status, [...QUEUE_FILTERS[filter]]))
    .orderBy(filter === 'done' ? desc(R.updatedAt) : asc(R.createdAt))
    .limit(300)
}

export async function queueCounts(d: DbOrTx) {
  const rows = await d
    .select({ status: R.status, n: sql<number>`count(*)::int` })
    .from(R)
    .groupBy(R.status)
  const by = new Map(rows.map((r) => [r.status, r.n]))
  const out = {} as Record<QueueFilter, number>
  for (const [k, v] of Object.entries(QUEUE_FILTERS))
    out[k as QueueFilter] = v.reduce((s, st) => s + (by.get(st) ?? 0), 0)
  return out
}

export async function getRequestForStaff(d: DbOrTx, id: string) {
  const [row] = await d
    .select({
      r: R,
      email: tables.users.email,
      name: tables.users.name,
      campaignStatus: tables.campaigns.status,
      clientId: tables.campaigns.clientId,
    })
    .from(R)
    .innerJoin(tables.users, eq(tables.users.id, R.userId))
    .leftJoin(tables.campaigns, eq(tables.campaigns.id, R.campaignId))
    .where(eq(R.id, id))
  return row ?? null
}

async function lockRequest(tx: DbOrTx, id: string) {
  const [r] = await tx.select().from(R).where(eq(R.id, id)).for('update')
  if (!r) throw new MemberCampaignError('This request no longer exists.')
  return r
}

const noteSchema = z.string().trim().min(1, 'Write a note.').max(1000, 'Keep the note under 1,000 characters.')
const refSchema = z
  .string()
  .trim()
  .min(1, 'Enter the payment reference.')
  .max(200, 'Keep the reference under 200 characters.')

function parse<T>(schema: z.ZodType<T>, v: unknown): T {
  const r = schema.safeParse(v)
  if (!r.success) throw new MemberCampaignError(r.error.issues[0]?.message ?? 'Check the form.')
  return r.data
}

/** The draft campaign's fields: the member's brief, link and platforms, the clipper budget, the rate. */
export function draftCampaignForm(r: Request, clientId: string, rateCentsPer1000: number): CampaignForm {
  const t = TEMPLATES.clipping.defaults
  return {
    title: r.title,
    type: 'clipping',
    clientId,
    coverImageUrl: null,
    briefMarkdown: [r.brief, r.contentUrl ? `Source content: ${r.contentUrl}` : ''].filter(Boolean).join('\n\n'),
    assets: r.contentUrl ? [{ label: 'Source content', url: r.contentUrl }] : [],
    examplePosts: [],
    platforms: r.platforms as CampaignForm['platforms'],
    budgetCents: r.creatorBudgetCents,
    rateCentsPer1000,
    capPerPostCents: null,
    capPerCreatorCents: null,
    minViewsToEarn: null,
    minEngagementBps: null,
    maxPostsPerAccount: null,
    minFollowers: null,
    minAccountAgeDays: null,
    languages: null,
    allowedRegions: null,
    blockedRegions: null,
    requiredHashtags: t.requiredHashtags?.length ? t.requiredHashtags : null,
    requireAdDisclosure: t.requireAdDisclosure ?? true,
    minDurationSeconds: t.minDurationSeconds ?? null,
    keepLiveDays: t.keepLiveDays ?? null,
    visibility: 'public',
    accessCode: null,
    startAt: null,
    endAt: null,
    termsDraftMarkdown: null,
    templateFields: {},
  }
}

/**
 * Approve a paid self-serve request: the member's client (reused from an earlier approved request, or
 * created now with no service fee on top) and a draft campaign with the clipper budget, through the
 * campaigns service, all in one transaction. No money moves here.
 */
export async function approveRequest(
  d: Db,
  staffId: string,
  id: string,
  input: { note: unknown; rateCentsPer1000: number },
) {
  const note = parse(noteSchema, input.note)
  if (!Number.isSafeInteger(input.rateCentsPer1000) || input.rateCentsPer1000 <= 0)
    throw new MemberCampaignError('Enter the rate per 1,000 views.')
  return d.transaction(async (tx) => {
    const r = await lockRequest(tx, id)
    if (r.kind !== 'self_serve' || r.status !== 'paid' || r.campaignId)
      throw new MemberCampaignError('Only a paid campaign that has not been reviewed can be approved.')
    if (r.creatorBudgetCents <= 0)
      throw new MemberCampaignError('This request has no clipper budget left after the fee.')
    const [user] = await tx.select().from(tables.users).where(eq(tables.users.id, r.userId))
    if (!user) throw new MemberCampaignError('The member account no longer exists.')
    const [earlier] = await tx
      .select({ clientId: tables.campaigns.clientId })
      .from(R)
      .innerJoin(tables.campaigns, eq(tables.campaigns.id, R.campaignId))
      .where(and(eq(R.userId, r.userId), isNotNull(tables.campaigns.clientId)))
      .orderBy(asc(R.createdAt))
      .limit(1)
    // The campaigns service opens its own transaction; on a transaction handle that is a savepoint, so
    // everything here commits or rolls back together.
    const txDb = tx as unknown as Db
    const clientId =
      earlier?.clientId ??
      (
        await createClient(txDb, staffId, {
          name: user.name?.trim() || user.email,
          contactName: user.name?.trim() || null,
          contactEmail: user.email,
          serviceFeeBps: 0,
          notes:
            'Member account. Member campaigns are paid in full by the member; the platform fee comes off that ' +
            'payment, so this client has no service fee on top.',
        })
      ).id
    const campaign = await createDraft(txDb, staffId, draftCampaignForm(r, clientId, input.rateCentsPer1000))
    const now = new Date()
    await tx
      .update(R)
      .set({
        status: 'approved',
        reviewedBy: staffId,
        reviewedAt: now,
        staffNote: note,
        campaignId: campaign.id,
        rateCentsPer1000: input.rateCentsPer1000,
        updatedAt: now,
      })
      .where(eq(R.id, id))
    await writeAudit(tx, {
      actorId: staffId,
      action: 'member_campaign.approve',
      entity: 'member_campaign_request',
      entityId: id,
      before: { status: r.status },
      after: { status: 'approved', note, campaignId: campaign.id, clientId, rateCentsPer1000: input.rateCentsPer1000 },
    })
    await notify(tx, r.userId, 'campaign_event', {
      title: 'Your campaign was approved',
      body: `"${r.title}" was approved. The team is setting it up and will let you know when it is live.`,
      link: `/member/campaigns/${id}`,
    })
    return { campaignId: campaign.id, clientId }
  })
}

/** Reject a request that is waiting for payment or paid. A paid one must be refunded in Whop by staff. */
export async function rejectRequest(d: Db, staffId: string, id: string, input: { note: unknown }) {
  const note = parse(noteSchema, input.note)
  return d.transaction(async (tx) => {
    const r = await lockRequest(tx, id)
    if (r.kind !== 'self_serve' || !['paid', 'awaiting_payment', 'draft'].includes(r.status))
      throw new MemberCampaignError('Only a campaign that is waiting for payment or paid can be rejected.')
    const now = new Date()
    await tx
      .update(R)
      .set({ status: 'rejected', reviewedBy: staffId, reviewedAt: now, staffNote: note, updatedAt: now })
      .where(eq(R.id, id))
    await writeAudit(tx, {
      actorId: staffId,
      action: 'member_campaign.reject',
      entity: 'member_campaign_request',
      entityId: id,
      before: { status: r.status },
      after: { status: 'rejected', note },
    })
    await notify(tx, r.userId, 'campaign_event', {
      title: 'Your campaign was not approved',
      body: r.paidAt
        ? `"${r.title}" was not approved. The team will refund your payment. ${note}`
        : `"${r.title}" was not approved. ${note}`,
      link: `/member/campaigns/${id}`,
    })
    return { needsRefund: !!r.paidAt }
  })
}

/** Staff refunded the payment in Whop (or by bank). Records it; no money moves here. */
export async function markRefunded(d: Db, staffId: string, id: string, input: { note: unknown }) {
  const note = parse(noteSchema, input.note)
  return d.transaction(async (tx) => {
    const r = await lockRequest(tx, id)
    if (r.status !== 'rejected' || !r.paidAt)
      throw new MemberCampaignError('Only a paid campaign that was not approved can be marked refunded.')
    await tx.update(R).set({ status: 'refunded', updatedAt: new Date() }).where(eq(R.id, id))
    await writeAudit(tx, {
      actorId: staffId,
      action: 'member_campaign.refund',
      entity: 'member_campaign_request',
      entityId: id,
      before: { status: r.status },
      after: { status: 'refunded', note, amountCents: r.budgetCents },
    })
    await notify(tx, r.userId, 'campaign_event', {
      title: 'Your campaign budget was refunded',
      body: `${formatDollars(r.budgetCents)} for "${r.title}" was refunded.`,
      link: `/member/campaigns/${id}`,
    })
  })
}

/** Card payment is off: finance marks a budget paid by invoice or bank transfer, with its reference. */
export async function markPaidByHand(d: Db, staffId: string, id: string, input: { reference: unknown }) {
  const reference = parse(refSchema, input.reference)
  return d.transaction(async (tx) => {
    const r = await lockRequest(tx, id)
    if (r.kind !== 'self_serve' || !['awaiting_payment', 'draft'].includes(r.status))
      throw new MemberCampaignError('Only a campaign that is waiting for payment can be marked paid.')
    const now = new Date()
    await tx.update(R).set({ status: 'paid', paidAt: now, updatedAt: now }).where(eq(R.id, id))
    await writeAudit(tx, {
      actorId: staffId,
      action: 'member_campaign.paid',
      entity: 'member_campaign_request',
      entityId: id,
      before: { status: r.status },
      after: { status: 'paid', reference, amountCents: r.budgetCents, via: 'staff' },
    })
    await notify(tx, r.userId, 'campaign_event', {
      title: 'We received your campaign budget',
      body: `${formatDollars(r.budgetCents)} for "${r.title}". The team will review it and let you know.`,
      link: `/member/campaigns/${id}`,
    })
  })
}

/** A done-for-you application: staff got in touch. */
export async function markContacted(d: Db, staffId: string, id: string, input: { note: unknown }) {
  const note = parse(noteSchema, input.note)
  return d.transaction(async (tx) => {
    const r = await lockRequest(tx, id)
    if (r.kind !== 'large' || r.status !== 'submitted')
      throw new MemberCampaignError('Only a new application can be marked contacted.')
    const now = new Date()
    await tx
      .update(R)
      .set({ status: 'contacted', reviewedBy: staffId, reviewedAt: now, staffNote: note, updatedAt: now })
      .where(eq(R.id, id))
    await writeAudit(tx, {
      actorId: staffId,
      action: 'member_campaign.contacted',
      entity: 'member_campaign_request',
      entityId: id,
      before: { status: r.status },
      after: { status: 'contacted', note },
    })
  })
}

export const platformNames = (ps: string[]) =>
  ps.map((p) => PLATFORM_LABELS[p as Platform] ?? p).join(', ') || 'None chosen'
