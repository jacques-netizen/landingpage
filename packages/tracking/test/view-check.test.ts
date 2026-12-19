import {
  campaignFormSchema,
  closeCampaign,
  createClient,
  createDraft,
  fundCampaign,
  joinCampaign,
  publishCampaign,
  recordClientFunding,
  type CampaignFormInput,
} from '@mde/campaigns'
import { createDb, tables } from '@mde/db'
import { MockProvider, ProviderRouter, type MockState } from '@mde/platforms'
import { submitPost } from '@mde/submissions'
import { and, eq, sql as dsql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  recheckAccount,
  reviveUnscheduled,
  runDueViewChecks,
  runReleases,
  runViewCheck,
  staleCampaigns,
  trackingStatus,
  type CheckOutcome,
} from '../src'

const { db, sql } = createDb(process.env.DATABASE_URL!, { max: 4, onnotice: () => {} })
afterAll(() => sql.end())

let state: MockState = {}
const router = new ProviderRouter([new MockProvider(() => state)], { backoffMs: 1, attempts: 1, log: () => {} })
const HOUR = 3_600_000

let n = 0
const uniq = () => `${Date.now() % 1e9}${++n}`
let staffId: string
let clientId: string
beforeAll(async () => {
  const [u] = await db
    .insert(tables.users)
    .values({ email: `staff-${uniq()}@test.invalid` })
    .returning()
  staffId = u!.id
  clientId = (
    await createClient(db, staffId, { name: 'C', contactName: null, contactEmail: null, serviceFeeBps: 0, notes: null })
  ).id
})

async function setup(over: Partial<CampaignFormInput> = {}, followers = 50_000) {
  const c = await createDraft(
    db,
    staffId,
    campaignFormSchema.parse({
      title: 'Tracking test',
      type: 'clipping',
      clientId,
      coverImageUrl: '/designed/camp-clip.png',
      briefMarkdown: 'b',
      assets: '',
      examplePosts: '',
      platforms: ['tiktok'],
      budgetCents: '$1,000.00',
      rateCentsPer1000: '$2.00',
      capPerPostCents: '$300.00',
      capPerCreatorCents: '',
      minViewsToEarn: '1000',
      minEngagementBps: '',
      maxPostsPerAccount: '',
      minFollowers: '',
      minAccountAgeDays: '',
      languages: '',
      allowedRegions: '',
      blockedRegions: '',
      requiredHashtags: '',
      requireAdDisclosure: false,
      minDurationSeconds: '',
      keepLiveDays: '30',
      visibility: 'public',
      accessCode: '',
      startAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      endAt: '',
      termsDraftMarkdown: 'Rules.',
      templateFields: {},
      ...over,
    }),
  )
  await recordClientFunding(db, staffId, { clientId, amountCents: 100_000, reference: `INV-${c.id}` })
  await fundCampaign(db, staffId, c.id)
  await publishCampaign(db, staffId, c.id)

  const [creator] = await db
    .insert(tables.users)
    .values({ email: `cr-${uniq()}@test.invalid` })
    .returning()
  await db.insert(tables.creatorProfiles).values({ userId: creator!.id })
  const handle = `maya${uniq()}`
  const [acc] = await db
    .insert(tables.linkedAccounts)
    .values({
      creatorId: creator!.id,
      platform: 'tiktok',
      handle,
      linkMethod: 'bio_code',
      status: 'verified',
      platformUserId: `tt-${handle}`,
      followers,
    })
    .returning()
  await joinCampaign(db, creator!.id, c.id)

  const pid = `75${uniq()}`.padEnd(19, '0').slice(0, 19)
  const key = `tiktok:${pid}`
  const post = (views: number, extra: object = {}) => {
    state = {
      ...state,
      posts: {
        ...state.posts,
        [key]: {
          authorPlatformUserId: acc!.platformUserId,
          publishedAt: new Date(Date.now() - HOUR).toISOString(),
          views,
          likes: Math.floor(views / 20),
          comments: Math.floor(views / 200),
          shares: 0,
          ...extra,
        },
      },
    }
  }
  post(500)
  const t0 = new Date()
  const r = await submitPost(
    db,
    { creatorId: creator!.id, campaignId: c.id, postUrl: `https://www.tiktok.com/@${handle}/video/${pid}` },
    { router, now: t0 },
  )
  expect(r.outcome).toBe('needs_review')
  const id = r.submissionId!
  // Review arrives in Phase 5; here a reviewer approves directly.
  await db.update(tables.submissions).set({ state: 'approved' }).where(eq(tables.submissions.id, id))
  const sub = async () => (await db.select().from(tables.submissions).where(eq(tables.submissions.id, id)))[0]!
  const pending = async () => {
    const rows = await db.execute(dsql`select coalesce(sum(e.amount_cents),0)::bigint as b from ledger_entries e
      join ledger_accounts a on a.id = e.account_id where a.kind = 'creator_pending' and a.owner_id = ${creator!.id}`)
    return Number((rows[0] as { b: string }).b)
  }
  /** Run the check due at t (hours after submission). */
  // Tests read the details of checks that ran; a check that did not run reads as { ran: false }.
  const check = async (hours: number) =>
    (await runViewCheck(db, id, { router, now: new Date(t0.getTime() + hours * HOUR) })) as Extract<
      CheckOutcome,
      { ran: true }
    >
  return { c, id, sub, pending, post, check, account: acc!, t0 }
}
const t0Of = (t: { t0: Date }) => t.t0.getTime()

describe('view checks and earnings', () => {
  it('grows pending earnings with rising views, matching a hand calculation', async () => {
    const t = await setup()
    // 500 views at submission, and they count too (owner rule, 2026-10-26: every view of the post counts,
    // before and after it was submitted). Rate $2.00 per 1,000, minimum 1,000 counted views, cap $300.00 a post.
    const steps: [number, number, number][] = [
      // [views, counted, expected pending cents]
      [900, 900, 0], // below the minimum: nothing yet
      [1_000, 1_000, 200], // 1,000 x $2.00 / 1,000 = $2.00
      [6_000, 6_000, 1_200], // $12.00
      [60_734, 60_734, 12_146], // floor(60,734 x 200 / 1,000) = 12,146
      [250_000, 250_000, 30_000], // $500.00 capped at $300.00
    ]
    let hours = 2
    for (const [views, counted, cents] of steps) {
      t.post(views)
      expect((await t.check(hours)).ran).toBe(true)
      const s = await t.sub()
      expect(s.countedViews).toBe(counted)
      expect(s.earnedCents).toBe(cents)
      expect(await t.pending()).toBe(cents)
      hours += 2
    }
    expect((await t.sub()).state).toBe('earning')
  })

  it('counts the views a post already had when it was submitted (owner rule, 2026-10-26)', async () => {
    const t = await setup()
    // 12,000 views at submission, 17,000 now: all 17,000 count, $34.00 at $2.00 per 1,000.
    t.post(17_000)
    expect((await t.check(2)).deltaCents).toBe(3_400)
    expect(await t.sub()).toMatchObject({
      baselineViews: 0,
      latestViews: 17_000,
      countedViews: 17_000,
      earnedCents: 3_400,
    })
  })

  it('a post submitted while the platform was down counts every view from the first check that works', async () => {
    state = { ...state, down: true }
    const t = await setup()
    state = { ...state, down: false }
    expect(await t.sub()).toMatchObject({ baselineViews: 0, publishedAt: null })
    t.post(3_000)
    expect((await t.check(2)).result).toBe('checked')
    expect(await t.sub()).toMatchObject({ baselineViews: 0, latestViews: 3_000, countedViews: 3_000, earnedCents: 600 })
    expect((await t.sub()).publishedAt).not.toBeNull()
    t.post(5_000)
    expect((await t.check(4)).deltaCents).toBe(400)
    expect(await t.sub()).toMatchObject({ countedViews: 5_000, earnedCents: 1_000 })
  })

  it('a first check that comes days late counts every view, and corrects a baseline a late check set', async () => {
    state = { ...state, down: true }
    const t = await setup()
    state = { ...state, down: false }
    // Nothing worked for 3 days (the outage of 2026-10-14). The first check that works counts everything:
    // 3,000 views at $2.00 per 1,000 = $6.00, not a new baseline of 3,000.
    t.post(3_000)
    expect((await t.check(72)).deltaCents).toBe(600)
    expect(await t.sub()).toMatchObject({ baselineViews: 0, latestViews: 3_000, countedViews: 3_000, earnedCents: 600 })

    // A post whose baseline an earlier late check already set (before this rule) is corrected on its next check.
    state = { ...state, down: true }
    const u = await setup()
    state = { ...state, down: false }
    u.post(2_500)
    await u.check(96)
    await db
      .update(tables.submissions)
      .set({ baselineViews: 2_500, countedViews: 0, earnedCents: 0 })
      .where(eq(tables.submissions.id, u.id))
    u.post(2_600)
    expect((await u.check(103)).deltaCents).toBe(520)
    expect(await u.sub()).toMatchObject({ baselineViews: 0, countedViews: 2_600, earnedCents: 520 })
  })

  it('names a live campaign whose posts have had no snapshot for over 3 hours (owner request, 2026-10-12)', async () => {
    const t = await setup()
    // Just submitted: its snapshot is fresh, so nothing is stale yet.
    expect((await staleCampaigns(db, new Date())).map((c) => c.id)).not.toContain(t.c.id)
    // Four hours on with no check: stale. A check that works clears it.
    const later = new Date(Date.now() + 4 * HOUR)
    expect((await staleCampaigns(db, later)).map((c) => c.id)).toContain(t.c.id)
    t.post(2_000)
    await t.check(4)
    expect((await staleCampaigns(db, later)).map((c) => c.id)).not.toContain(t.c.id)
  })

  it('a tracked post that lost its check schedule is put back on the hourly check', async () => {
    const t = await setup()
    // Whatever cleared it, a live campaign's post must never sit on "No check yet".
    await db.update(tables.submissions).set({ nextCheckAt: null }).where(eq(tables.submissions.id, t.id))
    const status = (await trackingStatus(db)).find((c) => c.id === t.c.id)!
    expect(status.unscheduledPosts).toBe(1)
    t.post(3_000)
    const now = new Date(t0Of(t) + 2 * HOUR)
    const totals = await runDueViewChecks(db, { router, now })
    expect(totals.revived).toBeGreaterThanOrEqual(1)
    const s = await t.sub()
    expect(s.latestViews).toBe(3_000)
    expect(s.nextCheckAt).not.toBeNull()
    expect((await trackingStatus(db)).find((c) => c.id === t.c.id)!.unscheduledPosts).toBe(0)
    // A rejected post stays off the schedule.
    await db
      .update(tables.submissions)
      .set({ state: 'rejected', nextCheckAt: null })
      .where(eq(tables.submissions.id, t.id))
    expect(await reviveUnscheduled(db, now)).toBe(0)
    expect((await t.sub()).nextCheckAt).toBeNull()
  })

  it('running the same check twice changes nothing', async () => {
    const t = await setup()
    t.post(5_500)
    expect((await t.check(2)).ran).toBe(true)
    const before = await t.sub()
    const snaps = async () =>
      (await db.select().from(tables.viewSnapshots).where(eq(tables.viewSnapshots.submissionId, t.id))).length
    const snapCount = await snaps()
    // The same slot again: already claimed, so nothing runs.
    expect(await t.check(2)).toEqual({ ran: false })
    expect(await snaps()).toBe(snapCount)
    // Forced due again with the same data: a snapshot is kept, but no money or views move.
    await db
      .update(tables.submissions)
      .set({ nextCheckAt: new Date(0) })
      .where(eq(tables.submissions.id, t.id))
    const again = await t.check(2)
    expect(again).toMatchObject({ ran: true, deltaCents: 0 })
    const after = await t.sub()
    expect(after.earnedCents).toBe(before.earnedCents)
    expect(after.countedViews).toBe(before.countedViews)
    expect(await t.pending()).toBe(before.earnedCents)
    const tx = await db.select().from(tables.ledgerTransactions).where(eq(tables.ledgerTransactions.submissionId, t.id))
    expect(tx).toHaveLength(1)
  })

  it('a scripted view jump creates a flag and pauses earnings', async () => {
    const t = await setup()
    let hours = 2
    let views = 500
    for (let i = 0; i < 6; i++) {
      views += 1_000
      t.post(views)
      await t.check(hours)
      hours += 2
    }
    const earned = (await t.sub()).earnedCents
    t.post(views + 50_000) // 50 times the usual growth
    const r = await t.check(hours)
    expect(r).toMatchObject({ ran: true, flags: ['view_jump'], deltaCents: 0 })
    const s = await t.sub()
    expect(s.state).toBe('flagged')
    expect(s.earnedCents).toBe(earned)
    const flags = await db
      .select()
      .from(tables.fraudFlags)
      .where(and(eq(tables.fraudFlags.submissionId, t.id), eq(tables.fraudFlags.kind, 'view_jump')))
    expect(flags).toMatchObject([{ status: 'open', detail: { previousState: 'earning' } }])
    // Paused: more views earn nothing until staff clear the flag.
    t.post(views + 60_000)
    expect((await t.check(hours + 2)).deltaCents).toBe(0)
  })

  it('flags a post whose author changed and one with too little engagement', async () => {
    const t = await setup()
    t.post(2_000, { authorPlatformUserId: 'someone-else' })
    expect((await t.check(2)).flags).toEqual(['wrong_author'])
    const u = await setup()
    u.post(20_000, { likes: 10, comments: 2, shares: 0 })
    expect((await u.check(2)).flags).toEqual(['engagement_below_floor'])
  })

  it('removes a post missing for the grace period and reverses its pending earnings', async () => {
    const t = await setup()
    t.post(10_000)
    await t.check(2)
    expect(await t.pending()).toBe(2_000)
    t.post(0, { exists: false })
    expect((await t.check(4)).result).toBe('missing')
    expect((await t.sub()).state).toBe('earning')
    expect((await t.check(30)).result).toBe('missing')
    expect((await t.check(52)).result).toBe('removed') // 48 hours after it went missing
    const s = await t.sub()
    expect(s).toMatchObject({
      state: 'removed',
      reasonCode: 'deleted_or_edited_post',
      earnedCents: 0,
      nextCheckAt: null,
    })
    expect(await t.pending()).toBe(0)
    const [note] = await db
      .select()
      .from(tables.notifications)
      .where(eq(tables.notifications.userId, t.account.creatorId))
    expect(note).toMatchObject({ kind: 'submission_removed', title: 'Your post was removed' })
    expect(note!.body).toContain('You can appeal from your submissions.')
  })

  it('a post that comes back during the grace period carries on', async () => {
    const t = await setup()
    t.post(0, { exists: false })
    await t.check(2)
    t.post(3_000)
    expect((await t.check(20)).result).toBe('checked')
    expect((await t.sub()).missingSince).toBeNull()
  })

  it('runs every due check, and the next is scheduled by the interval table', async () => {
    const t = await setup()
    t.post(1_200)
    const now = new Date(Date.now() + 3 * HOUR)
    const totals = await runDueViewChecks(db, { router, now })
    expect(totals.checked).toBeGreaterThanOrEqual(1)
    // Hourly while the campaign runs (client report brief, 2026-10-12).
    expect((await t.sub()).nextCheckAt!.getTime()).toBe(now.getTime() + 1 * HOUR)
  })

  it('a follower drop on the account flags its posts and pauses the ones earning', async () => {
    const t = await setup({}, 10_000)
    t.post(3_000)
    await t.check(2)
    expect((await t.sub()).state).toBe('earning')
    state = {
      ...state,
      profiles: { [`tiktok:${t.account.handle}`]: { platformUserId: t.account.platformUserId!, followers: 4_000 } },
    }
    expect(await recheckAccount(db, t.account, { router })).toBe('follower_drop')
    const [flag] = await db.select().from(tables.fraudFlags).where(eq(tables.fraudFlags.submissionId, t.id))
    expect(flag).toMatchObject({
      kind: 'follower_drop',
      status: 'open',
      detail: { before: 10_000, after: 4_000, previousState: 'earning' },
    })
    expect((await t.sub()).state).toBe('flagged')
  })

  it('releases final posts after the review window and returns unused budget; flagged posts wait', async () => {
    const t = await setup()
    t.post(10_000)
    await t.check(2) // earns $20.00
    const u = await setup()
    const closedAt = new Date()
    await db.transaction((tx) => closeCampaign(tx, staffId, t.c.id, closedAt))
    expect((await t.sub()).state).toBe('final')
    // Not yet: the review window (7 days) is still running.
    expect((await runReleases(db, new Date(closedAt.getTime() + 6 * 86_400_000))).released).toBe(0)
    const later = new Date(closedAt.getTime() + 7 * 86_400_000 + 1)
    const r = await runReleases(db, later)
    expect(r.released).toBeGreaterThanOrEqual(1)
    expect((await t.sub()).state).toBe('paid_out')
    expect(await t.pending()).toBe(0)
    // Running again releases nothing new.
    const again = await runReleases(db, later)
    expect(again.releasedCents).toBe(0)
    // The creator hears once, with the amount and the date.
    const released = await db
      .select()
      .from(tables.notifications)
      .where(
        and(eq(tables.notifications.userId, t.account.creatorId), eq(tables.notifications.kind, 'earnings_released')),
      )
    expect(released).toHaveLength(1)
    expect(released[0]!.body).toBe(
      `$20.00 from ${t.c.title} became available to withdraw on ${later.toISOString().slice(0, 10)}.`,
    )

    // A post with an open flag stays held.
    u.post(2_000, { authorPlatformUserId: 'someone-else' })
    await u.check(2)
    await db.update(tables.submissions).set({ state: 'final' }).where(eq(tables.submissions.id, u.id))
    await db.transaction((tx) => closeCampaign(tx, staffId, u.c.id, closedAt))
    const held = await runReleases(db, later)
    expect(held.movedToReview).toBeGreaterThanOrEqual(1)
    // Held, and in the review queue where staff can see it (owner, 2026-12-19: money stuck in pending).
    expect((await u.sub()).state).toBe('flagged')
  })

  // Owner, 2026-12-19: "the money is still stuck at pending even after we have closed the campaign".
  it('a post flagged after its campaign closed goes to review, and is released once the flag is cleared', async () => {
    const t = await setup()
    t.post(10_000)
    await t.check(2) // earns $20.00
    const closedAt = new Date(t0Of(t) + 3 * HOUR)
    await db.transaction((tx) => closeCampaign(tx, staffId, t.c.id, closedAt))
    expect((await t.sub()).state).toBe('final')
    // A later check finds a post by someone else: flagged, so a reviewer sees it, not silently held.
    t.post(10_500, { authorPlatformUserId: 'someone-else' })
    expect((await t.check(4)).flags).toEqual(['wrong_author'])
    expect((await t.sub()).state).toBe('flagged')
    const later = new Date(closedAt.getTime() + 7 * 86_400_000 + 1)
    await runReleases(db, later)
    expect(await t.pending()).toBe(2_000)
    // Staff clear the flag: the post goes back to final and the next run releases it.
    await db
      .update(tables.fraudFlags)
      .set({ status: 'cleared', resolvedAt: later })
      .where(eq(tables.fraudFlags.submissionId, t.id))
    await db.update(tables.submissions).set({ state: 'final' }).where(eq(tables.submissions.id, t.id))
    await runReleases(db, later)
    expect((await t.sub()).state).toBe('paid_out')
    expect(await t.pending()).toBe(0)
  })

  it('a final post with an open flag from before is moved to review by the release run', async () => {
    const t = await setup()
    t.post(10_000)
    await t.check(2)
    const closedAt = new Date(t0Of(t) + 3 * HOUR)
    await db.transaction((tx) => closeCampaign(tx, staffId, t.c.id, closedAt))
    await db
      .insert(tables.fraudFlags)
      .values({ submissionId: t.id, kind: 'view_jump', detail: { previousState: 'final' } })
    await runReleases(db, new Date(closedAt.getTime() + 7 * 86_400_000 + 1))
    expect((await t.sub()).state).toBe('flagged')
    expect(await t.pending()).toBe(2_000)
  })

  it('a post approved after its campaign closed is released, not left pending', async () => {
    const t = await setup()
    t.post(10_000)
    await t.check(2) // earns $20.00
    const closedAt = new Date(t0Of(t) + 3 * HOUR)
    // Flagged when the campaign closed, so it was not made final; a reviewer approves it later.
    await db.update(tables.submissions).set({ state: 'flagged' }).where(eq(tables.submissions.id, t.id))
    await db.transaction((tx) => closeCampaign(tx, staffId, t.c.id, closedAt))
    expect((await t.sub()).state).toBe('flagged')
    await db.update(tables.submissions).set({ state: 'approved' }).where(eq(tables.submissions.id, t.id))
    const r = await runReleases(db, new Date(closedAt.getTime() + 7 * 86_400_000 + 1))
    expect(r.releasedCents).toBeGreaterThanOrEqual(2_000)
    expect((await t.sub()).state).toBe('paid_out')
    expect(await t.pending()).toBe(0)
  })
})

describe('sound check on music campaigns (owner, 2026-11-12)', () => {
  async function withSong(t: Awaited<ReturnType<typeof setup>>, soundRule: 'warn' | 'reject') {
    await db.insert(tables.musicTracks).values({
      campaignId: t.c.id,
      title: 'Song',
      launchDate: '2026-10-01',
      tiktokClipId: '7439295283975702544',
      soundRule,
    })
  }

  it('labels the post with the sound the platform reports', async () => {
    const t = await setup()
    await withSong(t, 'warn')
    t.post(2_000, { sound: { id: '7439295283975702544', title: 'Song', isOriginal: false } })
    await t.check(2)
    expect(await t.sub()).toMatchObject({ soundCheckStatus: 'matched', detectedSoundTitle: 'Song', state: 'earning' })
    // Warn: a different sound is labelled, nothing else changes.
    t.post(3_000, { sound: { id: '1', title: 'Other', isOriginal: false } })
    await t.check(4)
    expect(await t.sub()).toMatchObject({ soundCheckStatus: 'different_sound', state: 'earning' })
    // The platform said nothing about the sound.
    t.post(3_500, { sound: null })
    await t.check(6)
    expect((await t.sub()).soundCheckStatus).toBe('not_checked')
  })

  it('with the reject rule, flags the post for a reviewer once, and never rejects it', async () => {
    const t = await setup()
    await withSong(t, 'reject')
    t.post(2_000, { sound: { id: '5', title: 'original sound - maya', isOriginal: true } })
    const r = await t.check(2)
    expect(r.flags).toEqual(['sound_mismatch'])
    expect(await t.sub()).toMatchObject({ soundCheckStatus: 'original_sound', state: 'flagged' })
    // A reviewer clears it; the same sound on the next check does not flag it again.
    await db.update(tables.fraudFlags).set({ status: 'cleared' }).where(eq(tables.fraudFlags.submissionId, t.id))
    await db.update(tables.submissions).set({ state: 'approved' }).where(eq(tables.submissions.id, t.id))
    t.post(2_500, { sound: { id: '5', title: 'original sound - maya', isOriginal: true } })
    expect((await t.check(4)).flags).toEqual([])
    expect((await t.sub()).state).not.toBe('rejected')
  })

  it('leaves posts of campaigns with no song alone', async () => {
    const t = await setup()
    t.post(2_000, { sound: { id: '1', title: 'x', isOriginal: false } })
    await t.check(2)
    expect((await t.sub()).soundCheckStatus).toBeNull()
  })
})
