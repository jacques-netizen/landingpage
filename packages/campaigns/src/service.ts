// Campaign actions for staff and creators. Every staff action that changes data writes an audit row
// in the same database transaction. Money moves only through @mde/money.
import { getSetting, tables, writeAudit, type Db, type DbOrTx } from '@mde/db'
import {
  createPgStore,
  changeCampaignBudget as changeCampaignBudgetMoney,
  fundCampaign as fundCampaignMoney,
  recordClientFunding as recordFundingMoney,
  MoneyError,
  serviceFeeCents,
} from '@mde/money'
import { and, eq, inArray, sql } from 'drizzle-orm'
import crypto from 'node:crypto'
import type { CampaignForm } from './input'
import { noticeClosed, noticeFunding, noticeWentLive } from './notices'

export class CampaignError extends Error {
  constructor(
    readonly code:
      | 'not_found'
      | 'not_editable'
      | 'locked_after_funding'
      | 'not_funded'
      | 'incomplete'
      | 'wrong_status'
      | 'not_joinable'
      | 'access_code'
      | 'insufficient_client_funds'
      | 'budget_below_spent',
    message: string,
  ) {
    super(message)
    this.name = 'CampaignError'
  }
}

type Campaign = typeof tables.campaigns.$inferSelect

async function load(tx: DbOrTx, id: string, lock = false): Promise<Campaign> {
  const q = tx.select().from(tables.campaigns).where(eq(tables.campaigns.id, id))
  const [c] = lock ? await q.for('update') : await q
  if (!c) throw new CampaignError('not_found', 'No such campaign')
  return c
}

/** Has the campaign's budget been moved in from the client (02_DATA_AND_MONEY.md section 4)? */
export async function isFunded(tx: DbOrTx, campaignId: string) {
  const rows = await tx
    .select({ id: tables.ledgerTransactions.id })
    .from(tables.ledgerTransactions)
    .where(
      and(eq(tables.ledgerTransactions.kind, 'campaign_funded'), eq(tables.ledgerTransactions.campaignId, campaignId)),
    )
  return rows.length > 0
}

function columnsFrom(f: CampaignForm) {
  return {
    title: f.title,
    type: f.type,
    clientId: f.clientId,
    coverImageUrl: f.coverImageUrl,
    briefMarkdown: f.briefMarkdown,
    assets: f.assets,
    examplePosts: f.examplePosts,
    platforms: f.platforms,
    budgetCents: f.budgetCents,
    rateCentsPer1000: f.rateCentsPer1000,
    capPerPostCents: f.capPerPostCents,
    capPerCreatorCents: f.capPerCreatorCents,
    minViewsToEarn: f.minViewsToEarn ?? 0,
    minEngagementBps: f.minEngagementBps,
    maxPostsPerAccount: f.maxPostsPerAccount,
    minFollowers: f.minFollowers,
    minAccountAgeDays: f.minAccountAgeDays,
    languages: f.languages,
    allowedRegions: f.allowedRegions,
    blockedRegions: f.blockedRegions,
    requiredHashtags: f.requiredHashtags,
    requireAdDisclosure: f.requireAdDisclosure,
    minDurationSeconds: f.minDurationSeconds,
    keepLiveDays: f.keepLiveDays ?? 30,
    visibility: f.visibility,
    accessCode: f.visibility === 'private' ? f.accessCode : null,
    startAt: f.startAt,
    endAt: f.endAt,
    termsDraftMarkdown: f.termsDraftMarkdown,
    templateFields: f.templateFields,
  }
}

/** A new campaign, saved as a draft. */
export async function createDraft(db: Db, actorId: string, f: CampaignForm) {
  return db.transaction(async (tx) => {
    const [c] = await tx
      .insert(tables.campaigns)
      .values({
        ...columnsFrom(f),
        budgetCents: f.budgetCents!,
        rateCentsPer1000: f.rateCentsPer1000!,
        status: 'draft',
      })
      .returning()
    await writeAudit(tx, { actorId, action: 'campaign.create', entity: 'campaign', entityId: c!.id, after: c })
    return c!
  })
}

// Once live, the minimum views, the type and the client stay as they are. The rate may change: existing
// posts keep their locked rate (section 5.6). The budget may change at any time (owner request,
// 2026-10-07): the difference moves through the ledger. The caps per post and per creator may change
// too (owner request, 2026-10-15): the next check brings every post's earnings under the new cap.
const LOCKED_AFTER_FUNDING = [] as const
const LOCKED_AFTER_LIVE = ['minViewsToEarn', 'type', 'clientId'] as const

/**
 * Change a funded campaign's budget. A raise first records the client's payment for whatever their
 * held funds do not cover (budget difference plus fee), as going live does; a cut returns the unspent
 * difference and its fee to the client's balance. Never below what creators have already earned.
 */
export async function changeBudget(db: Db, actorId: string, id: string, budgetCents: number) {
  const c = await load(db, id)
  if (budgetCents === c.budgetCents) return { recordedCents: 0 }
  if (['closed', 'cancelled'].includes(c.status))
    throw new CampaignError(
      'not_editable',
      'The budget of an ended campaign cannot change. Resume it first, then change the budget.',
    )
  if (!(await isFunded(db, id)) || !c.clientId) {
    await db.update(tables.campaigns).set({ budgetCents }).where(eq(tables.campaigns.id, id))
    return { recordedCents: 0 }
  }
  let recordedCents = 0
  if (budgetCents > c.budgetCents) {
    const [client] = await db.select().from(tables.clients).where(eq(tables.clients.id, c.clientId))
    const needed =
      budgetCents -
      c.budgetCents +
      serviceFeeCents(budgetCents, client!.serviceFeeBps) -
      serviceFeeCents(c.budgetCents, client!.serviceFeeBps)
    const rows = await db.execute<{ b: string }>(sql`
      select coalesce(sum(e.amount_cents), 0) as b from ledger_entries e join ledger_accounts a on a.id = e.account_id
      where a.kind = 'client_funds_holding' and a.owner_id = ${c.clientId}`)
    const short = needed - Number(rows[0]!.b)
    if (short > 0) {
      await recordClientFunding(db, actorId, { clientId: c.clientId, amountCents: short, reference: `budget:${id}` })
      recordedCents = short
    }
  }
  try {
    await changeCampaignBudgetMoney(createPgStore(db), {
      campaignId: id,
      budgetCents,
      actorId,
      requestKey: crypto.randomUUID(),
    })
  } catch (e) {
    if (e instanceof MoneyError && e.code === 'budget_below_spent')
      throw new CampaignError('budget_below_spent', 'The budget cannot go below what creators have already earned.')
    throw e
  }
  return { recordedCents }
}

/** Save changes. Rule text changes on a published campaign become a new terms version. */
async function checkLocked(tx: DbOrTx, before: Campaign, next: ReturnType<typeof columnsFrom>) {
  // A closed campaign can still be edited (owner, 2026-11-19: make the Fay campaign private before
  // resuming it for one clipper), with the same locks as a live one; its budget stays as it is.
  if (before.status === 'cancelled') throw new CampaignError('not_editable', 'Cancelled campaigns cannot be edited.')
  const funded = await isFunded(tx, before.id)
  const published = ['live', 'closing', 'closed'].includes(before.status)
  const locked: readonly string[] = published ? LOCKED_AFTER_LIVE : funded ? LOCKED_AFTER_FUNDING : []
  for (const k of locked) {
    const a = before[k as keyof Campaign]
    const b = next[k as keyof typeof next]
    if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null))
      throw new CampaignError(
        'locked_after_funding',
        `${labelFor(k)} cannot change once the campaign is ${published ? 'live' : 'funded'}.`,
      )
  }
  return published
}

export async function updateCampaign(db: Db, actorId: string, id: string, f: CampaignForm) {
  const next = columnsFrom(f)
  // Refuse locked changes before any money moves, then change the budget through the ledger.
  await checkLocked(db, await load(db, id), next)
  if (next.budgetCents) await changeBudget(db, actorId, id, next.budgetCents)
  return db.transaction(async (tx) => {
    const before = await load(tx, id, true)
    const published = await checkLocked(tx, before, next)
    const [after] = await tx
      .update(tables.campaigns)
      .set({ ...next, budgetCents: next.budgetCents!, rateCentsPer1000: next.rateCentsPer1000! })
      .where(eq(tables.campaigns.id, id))
      .returning()
    await writeAudit(tx, { actorId, action: 'campaign.update', entity: 'campaign', entityId: id, before, after })
    if (published) await saveTermsVersionTx(tx, actorId, after!)
    return after!
  })
}

const labelFor = (k: string) =>
  ({
    budgetCents: 'The budget',
    capPerPostCents: 'The cap per post',
    capPerCreatorCents: 'The cap per creator',
    minViewsToEarn: 'The minimum views',
    type: 'The type',
    clientId: 'The client',
  })[k] ?? k

/** Save the rules text as a new terms version when it differs from the one in force. */
async function saveTermsVersionTx(tx: DbOrTx, actorId: string, c: Campaign) {
  const body = (c.termsDraftMarkdown ?? '').trim()
  if (!body) return null
  if (c.currentTermsVersionId) {
    const [cur] = await tx
      .select()
      .from(tables.termsVersions)
      .where(eq(tables.termsVersions.id, c.currentTermsVersionId))
    if (cur && cur.bodyMarkdown === body) return cur
  }
  const [v] = await tx
    .insert(tables.termsVersions)
    .values({ campaignId: c.id, bodyMarkdown: body, effectiveAt: new Date() })
    .returning()
  await tx.update(tables.campaigns).set({ currentTermsVersionId: v!.id }).where(eq(tables.campaigns.id, c.id))
  await writeAudit(tx, {
    actorId,
    action: 'terms.create',
    entity: 'campaign',
    entityId: c.id,
    after: { termsVersionId: v!.id },
  })
  return v!
}

/** What must be filled in before a campaign can be published. */
export function missingForPublish(c: Campaign): string[] {
  const missing: string[] = []
  if (!c.clientId) missing.push('client')
  if (!c.briefMarkdown) missing.push('brief')
  if (!c.coverImageUrl) missing.push('cover image')
  if (!(c.termsDraftMarkdown ?? '').trim()) missing.push('rules text')
  if (c.platforms.length === 0) missing.push('platforms')
  return missing
}

/**
 * Publish: lock the rules as a terms version and go live, but only when fully funded. An unfunded
 * campaign waits as awaiting_funding and goes live the moment it is funded.
 */
export async function publishCampaign(db: Db, actorId: string, id: string) {
  return db.transaction(async (tx) => {
    const c = await load(tx, id, true)
    if (!['draft', 'awaiting_funding'].includes(c.status))
      throw new CampaignError('wrong_status', `A ${c.status} campaign cannot be published.`)
    const missing = missingForPublish(c)
    if (missing.length) throw new CampaignError('incomplete', `Add the ${missing.join(', ')} before publishing.`)
    await saveTermsVersionTx(tx, actorId, c)
    const status = (await isFunded(tx, id)) ? 'live' : 'awaiting_funding'
    await tx.update(tables.campaigns).set({ status }).where(eq(tables.campaigns.id, id))
    if (status === 'live') await noticeWentLive(tx, c)
    await writeAudit(tx, {
      actorId,
      action: 'campaign.publish',
      entity: 'campaign',
      entityId: id,
      before: { status: c.status },
      after: { status },
    })
    return status
  })
}

/** Record money received from a client (finance). */
export async function recordClientFunding(
  db: Db,
  actorId: string,
  i: { clientId: string; amountCents: number; reference: string },
) {
  const r = await recordFundingMoney(createPgStore(db), { ...i, actorId })
  await noticeFunding(db, i.clientId, i.amountCents)
  return r
}

/** Move the budget and fee from the client's balance into the campaign. Goes live if it was waiting. */
export async function fundCampaign(db: Db, actorId: string, id: string) {
  const c = await load(db, id)
  if (['closed', 'cancelled'].includes(c.status))
    throw new CampaignError('wrong_status', `A ${c.status} campaign cannot be funded.`)
  try {
    await fundCampaignMoney(createPgStore(db), { campaignId: id, actorId })
  } catch (e) {
    if (e instanceof MoneyError && e.code === 'insufficient_client_funds')
      throw new CampaignError(
        'insufficient_client_funds',
        'The client has not paid enough for this budget and fee yet.',
      )
    throw e
  }
  return db.transaction(async (tx) => {
    const now = await load(tx, id, true)
    if (now.status === 'awaiting_funding') {
      await tx.update(tables.campaigns).set({ status: 'live' }).where(eq(tables.campaigns.id, id))
      await writeAudit(tx, {
        actorId,
        action: 'campaign.live',
        entity: 'campaign',
        entityId: id,
        before: { status: now.status },
        after: { status: 'live' },
      })
      await noticeWentLive(tx, now)
      return 'live'
    }
    return now.status
  })
}

/**
 * Put a campaign live in one step: record what the client still owes for budget plus fee (only the
 * difference from what they already paid in), fund the campaign and publish it. Each step is the same
 * audited money movement as doing them one by one. Nothing is recorded if the campaign is incomplete.
 */
export async function goLive(db: Db, actorId: string, id: string, opts: { reference?: string } = {}) {
  const c = await load(db, id)
  if (['live', 'closing'].includes(c.status)) return { status: c.status, recordedCents: 0 }
  if (!['draft', 'awaiting_funding'].includes(c.status))
    throw new CampaignError('wrong_status', `A ${c.status} campaign cannot go live.`)
  const missing = missingForPublish(c)
  if (missing.length || !c.clientId)
    throw new CampaignError('incomplete', `Add the ${(missing.length ? missing : ['client']).join(', ')} first.`)
  let recordedCents = 0
  if (!(await isFunded(db, id))) {
    const [client] = await db.select().from(tables.clients).where(eq(tables.clients.id, c.clientId))
    const owed = c.budgetCents + serviceFeeCents(c.budgetCents, client!.serviceFeeBps)
    const rows = await db.execute<{ b: string }>(sql`
      select coalesce(sum(e.amount_cents), 0) as b from ledger_entries e join ledger_accounts a on a.id = e.account_id
      where a.kind = 'client_funds_holding' and a.owner_id = ${c.clientId}`)
    const short = owed - Number(rows[0]!.b)
    if (short > 0) {
      await recordClientFunding(db, actorId, {
        clientId: c.clientId,
        amountCents: short,
        reference: opts.reference?.trim() || `golive:${id}`,
      })
      recordedCents = short
    }
    await fundCampaign(db, actorId, id)
  }
  const now = await load(db, id)
  const status = ['draft', 'awaiting_funding'].includes(now.status)
    ? await publishCampaign(db, actorId, id)
    : now.status
  return { status, recordedCents }
}

/** Copy a campaign as a new draft in the same series (for a standing client's next month). */
export async function copyCampaign(db: Db, actorId: string, id: string) {
  return db.transaction(async (tx) => {
    const c = await load(tx, id)
    const [copy] = await tx
      .insert(tables.campaigns)
      .values({
        clientId: c.clientId,
        seriesId: c.seriesId ?? c.id,
        type: c.type,
        title: c.title,
        coverImageUrl: c.coverImageUrl,
        briefMarkdown: c.briefMarkdown,
        assets: c.assets,
        examplePosts: c.examplePosts,
        platforms: c.platforms,
        budgetCents: c.budgetCents,
        rateCentsPer1000: c.rateCentsPer1000,
        capPerPostCents: c.capPerPostCents,
        capPerCreatorCents: c.capPerCreatorCents,
        minViewsToEarn: c.minViewsToEarn,
        minEngagementBps: c.minEngagementBps,
        maxPostsPerAccount: c.maxPostsPerAccount,
        minFollowers: c.minFollowers,
        minAccountAgeDays: c.minAccountAgeDays,
        languages: c.languages,
        allowedRegions: c.allowedRegions,
        blockedRegions: c.blockedRegions,
        requiredHashtags: c.requiredHashtags,
        requireAdDisclosure: c.requireAdDisclosure,
        minDurationSeconds: c.minDurationSeconds,
        keepLiveDays: c.keepLiveDays,
        visibility: c.visibility,
        accessCode: c.accessCode,
        templateFields: c.templateFields,
        termsDraftMarkdown: c.termsDraftMarkdown,
        status: 'draft',
      })
      .returning()
    if (!c.seriesId) await tx.update(tables.campaigns).set({ seriesId: c.id }).where(eq(tables.campaigns.id, c.id))
    await writeAudit(tx, {
      actorId,
      action: 'campaign.copy',
      entity: 'campaign',
      entityId: copy!.id,
      after: { copiedFrom: c.id },
    })
    return copy!
  })
}

/**
 * Close a campaign (02_DATA_AND_MONEY.md section 5.4): no new earnings, posts in approved or earning
 * become final, and earnings are released after the review window. actorId is null for the job.
 */
export async function closeCampaign(
  tx: DbOrTx,
  actorId: string | null,
  id: string,
  now = new Date(),
  /** Why it closed, for the audit log and the admin (owner, 2026-11-30: DALU kept closing and nobody could say why). */
  reason: string = actorId ? 'Closed by staff' : 'Closed automatically',
) {
  const c = await load(tx, id, true)
  if (!['live', 'closing'].includes(c.status))
    throw new CampaignError('wrong_status', `A ${c.status} campaign cannot be closed.`)
  const days = await getSetting(tx, 'review_window_days')
  const releaseAt = new Date(now.getTime() + days * 86_400_000)
  await tx
    .update(tables.campaigns)
    .set({ status: 'closed', closedAt: now, releaseAt })
    .where(eq(tables.campaigns.id, id))
  await tx
    .update(tables.submissions)
    .set({ state: 'final' })
    .where(and(eq(tables.submissions.campaignId, id), inArray(tables.submissions.state, ['approved', 'earning'])))
  await writeAudit(tx, {
    actorId,
    action: 'campaign.close',
    entity: 'campaign',
    entityId: id,
    before: { status: c.status },
    after: { status: 'closed', releaseAt, reason },
  })
  await noticeClosed(tx, c)
}

/**
 * Resume a closed campaign (owner request, 2026-10-26: one was closed before its last stats refresh, so
 * clippers' views stopped short). Possible only until its earnings are released: final posts go back to
 * approved and are checked at once, so views read from now on count again, up to the caps and the
 * budget. An end date already passed is cleared so the campaign is not closed again straight away; staff
 * close it themselves when the stats are in. Audited.
 */
export async function reopenCampaign(
  db: Db,
  actorId: string,
  id: string,
  now = new Date(),
  opts: { newPostsOnly?: boolean } = {},
) {
  return db.transaction(async (tx) => {
    const c = await load(tx, id, true)
    if (c.status !== 'closed' || c.deletedAt)
      throw new CampaignError('wrong_status', 'Only a closed campaign can be resumed.')
    const [released] = await tx.execute<{ n: string }>(sql`
      select (select count(*) from ledger_transactions where campaign_id = ${id} and kind = 'campaign_remainder_returned')
        + (select count(*) from submissions where campaign_id = ${id} and state = 'paid_out') as n`)
    if ((c.releaseAt && c.releaseAt <= now) || Number(released?.n ?? 0) > 0)
      throw new CampaignError(
        'wrong_status',
        'Its earnings have already been released to clippers, so it cannot be resumed. Start a new campaign instead.',
      )
    const clearEnd = !!c.endAt && c.endAt <= now
    await tx
      .update(tables.campaigns)
      .set({ status: 'live', closedAt: null, releaseAt: null, ...(clearEnd ? { endAt: null } : {}) })
      .where(eq(tables.campaigns.id, id))
    // For new posts only (owner, 2026-11-19): posts from before stay final, so they keep what they
    // earned, views can only correct them down, and they are released when the campaign closes again.
    const reopened = opts.newPostsOnly
      ? []
      : await tx
          .update(tables.submissions)
          .set({ state: 'approved', nextCheckAt: now })
          .where(and(eq(tables.submissions.campaignId, id), eq(tables.submissions.state, 'final')))
          .returning({ id: tables.submissions.id })
    await writeAudit(tx, {
      actorId,
      action: 'campaign.reopen',
      entity: 'campaign',
      entityId: id,
      before: { status: c.status, closedAt: c.closedAt, releaseAt: c.releaseAt, endAt: c.endAt },
      after: {
        status: 'live',
        posts: reopened.length,
        endAt: clearEnd ? null : c.endAt,
        newPostsOnly: !!opts.newPostsOnly,
      },
    })
    return { posts: reopened.length, endCleared: clearEnd }
  })
}

/**
 * Delete a campaign (owner request, 2026-10-07). One that never moved money and has no posts is removed
 * completely. Otherwise the books and creators' earnings depend on it, so it is closed if it is still
 * running (its unspent budget goes back to the client when it releases, as for any closed campaign) and
 * then hidden everywhere. Both are audited.
 */
export async function deleteCampaign(db: Db, actorId: string, id: string): Promise<'removed' | 'hidden'> {
  return db.transaction(async (tx) => {
    const c = await load(tx, id, true)
    const [money] = await tx
      .select({ id: tables.ledgerTransactions.id })
      .from(tables.ledgerTransactions)
      .where(eq(tables.ledgerTransactions.campaignId, id))
      .limit(1)
    const [post] = await tx
      .select({ id: tables.submissions.id })
      .from(tables.submissions)
      .where(eq(tables.submissions.campaignId, id))
      .limit(1)
    if (!money && !post) {
      await tx.delete(tables.clientReportLinks).where(eq(tables.clientReportLinks.campaignId, id))
      await tx.delete(tables.campaignMembers).where(eq(tables.campaignMembers.campaignId, id))
      await tx.update(tables.campaigns).set({ currentTermsVersionId: null }).where(eq(tables.campaigns.id, id))
      await tx.delete(tables.termsVersions).where(eq(tables.termsVersions.campaignId, id))
      await tx.delete(tables.campaigns).where(eq(tables.campaigns.id, id))
      await writeAudit(tx, { actorId, action: 'campaign.delete', entity: 'campaign', entityId: id, before: c })
      return 'removed'
    }
    if (['live', 'closing'].includes(c.status)) await closeCampaign(tx, actorId, id)
    else if (['draft', 'awaiting_funding'].includes(c.status)) {
      // Funded but never live: no posts can exist, so it closes at once and the budget is returned.
      await tx
        .update(tables.campaigns)
        .set({ status: 'closed', closedAt: new Date(), releaseAt: new Date() })
        .where(eq(tables.campaigns.id, id))
    }
    await tx.update(tables.campaigns).set({ deletedAt: new Date() }).where(eq(tables.campaigns.id, id))
    await writeAudit(tx, {
      actorId,
      action: 'campaign.hide',
      entity: 'campaign',
      entityId: id,
      before: { status: c.status },
      after: { deleted: true },
    })
    return 'hidden'
  })
}

/** Cancel a campaign that was never funded. A funded campaign is closed instead. */
export async function cancelCampaign(db: Db, actorId: string, id: string) {
  return db.transaction(async (tx) => {
    const c = await load(tx, id, true)
    if (!['draft', 'awaiting_funding'].includes(c.status))
      throw new CampaignError(
        'wrong_status',
        'Only campaigns that are not live can be cancelled. Close a live campaign instead.',
      )
    if (await isFunded(tx, id))
      throw new CampaignError(
        'wrong_status',
        'This campaign is funded. Close it instead so the budget is accounted for.',
      )
    await tx.update(tables.campaigns).set({ status: 'cancelled' }).where(eq(tables.campaigns.id, id))
    await writeAudit(tx, {
      actorId,
      action: 'campaign.cancel',
      entity: 'campaign',
      entityId: id,
      before: { status: c.status },
      after: { status: 'cancelled' },
    })
  })
}

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a.trim().toUpperCase())
  const y = Buffer.from(b.trim().toUpperCase())
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

/** A creator joins a live campaign. Private campaigns need their access code. Joining twice is fine. */
export async function joinCampaign(
  db: Db,
  creatorId: string,
  id: string,
  accessCode?: string,
  /** The partner link the creator came through (owner, 2026-12-21). A creator already in keeps theirs. */
  opts: { partnerLinkId?: string | null } = {},
) {
  const c = await load(db, id)
  if (!['live'].includes(c.status))
    throw new CampaignError('not_joinable', 'This campaign is not open to new creators.')
  if (c.visibility === 'private' && !(accessCode && c.accessCode && safeEqual(accessCode, c.accessCode)))
    throw new CampaignError(
      'access_code',
      'That access code is not right. Check it with the person who shared the campaign.',
    )
  await db
    .insert(tables.campaignMembers)
    .values({ campaignId: id, creatorId, partnerLinkId: opts.partnerLinkId ?? null })
    .onConflictDoNothing()
}

export async function isMember(db: DbOrTx, creatorId: string, campaignId: string) {
  const rows = await db.execute(
    sql`select 1 from campaign_members where campaign_id = ${campaignId} and creator_id = ${creatorId}`,
  )
  return rows.length > 0
}

/** Create a client record (finance). */
export async function createClient(
  db: Db,
  actorId: string,
  i: {
    name: string
    contactName: string | null
    contactEmail: string | null
    serviceFeeBps: number
    notes: string | null
  },
) {
  return db.transaction(async (tx) => {
    const [c] = await tx.insert(tables.clients).values(i).returning()
    await writeAudit(tx, { actorId, action: 'client.create', entity: 'client', entityId: c!.id, after: c })
    return c!
  })
}

export async function updateClient(
  db: Db,
  actorId: string,
  id: string,
  i: {
    name: string
    contactName: string | null
    contactEmail: string | null
    serviceFeeBps: number
    notes: string | null
  },
) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(tables.clients).where(eq(tables.clients.id, id)).for('update')
    if (!before) throw new CampaignError('not_found', 'No such client')
    const [after] = await tx.update(tables.clients).set(i).where(eq(tables.clients.id, id)).returning()
    await writeAudit(tx, { actorId, action: 'client.update', entity: 'client', entityId: id, before, after })
    return after!
  })
}

/**
 * Keep a campaign open (owner, 2026-12-01: "stop the DALU campaign from closing"): it is never closed
 * automatically, by end date or budget, only by staff. Clippers still cannot earn past the budget.
 * Turning it off lets the lifecycle job close it again when due. Audited.
 */
export async function setKeepOpen(db: Db, actorId: string | null, id: string, keepOpen: boolean) {
  return db.transaction(async (tx) => {
    const c = await load(tx, id, true)
    if (c.keepOpen === keepOpen) return { changed: false }
    await tx.update(tables.campaigns).set({ keepOpen }).where(eq(tables.campaigns.id, id))
    // Already moved to closing because the budget ran out: back to live, as it is kept open now.
    if (keepOpen && c.status === 'closing')
      await tx.update(tables.campaigns).set({ status: 'live' }).where(eq(tables.campaigns.id, id))
    await writeAudit(tx, {
      actorId,
      action: keepOpen ? 'campaign.keep_open' : 'campaign.auto_close',
      entity: 'campaign',
      entityId: id,
      before: { keepOpen: c.keepOpen, status: c.status },
      after: { keepOpen },
    })
    return { changed: true }
  })
}
