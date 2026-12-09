// Referrals (owner, 2026-12-09: "each creator gets a unique invite link and earns a percentage of the
// earnings of the creators they invite"; chosen: taken from the invitee, for their first 90 days). When an
// invitee's post is released, the referral share (5% by default, a setting) moves from the invitee's
// available balance to the inviter's, for posts submitted within 90 days of the invitee joining through
// the link. Whole cents, rounded down; released once per post.
import { tables } from '@mde/db'
import { eq } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'
import { accrueEarnings, releaseEarnings } from '../src'
import { balanceOf, connect, fundedCampaign, makeSubmission, makeUser } from './fixtures'

const ctx = connect()
const { db, store } = ctx
afterAll(() => ctx.client.end())

const OPEN = { capPerPostCents: null, capPerCreatorCents: null, minViewsToEarn: 0 }
const DAY = 86_400_000

async function invite(inviter: string, invitee: string, referredAt = new Date()) {
  await db.update(tables.users).set({ referredBy: inviter, referredAt }).where(eq(tables.users.id, invitee))
}

/** A post by the creator that earns 2,000 cents (10,000 views at 200 per 1,000), then is released. */
async function earnAndRelease(
  c: Awaited<ReturnType<typeof fundedCampaign>>,
  creator: string,
  submittedAt = new Date(),
) {
  const s = await makeSubmission(db, c, creator, { countedViews: 10_000 })
  await db.update(tables.submissions).set({ submittedAt }).where(eq(tables.submissions.id, s))
  await accrueEarnings(store, { submissionId: s })
  await db.update(tables.submissions).set({ state: 'final' }).where(eq(tables.submissions.id, s))
  return { s, r: await releaseEarnings(store, { submissionId: s }) }
}

describe('referral share', () => {
  it('moves 5% of a released post from the invitee to the inviter', async () => {
    const c = await fundedCampaign(ctx, OPEN)
    const inviter = await makeUser(db)
    const invitee = await makeUser(db)
    await invite(inviter, invitee)
    const { r } = await earnAndRelease(c, invitee)
    expect(r.releasedCents).toBe(2_000)
    expect(r.referralCents).toBe(100)
    expect(await balanceOf(db, 'creator_available', invitee)).toBe(1_900)
    expect(await balanceOf(db, 'creator_available', inviter)).toBe(100)
  })

  it('rounds down and is taken once, even if the release runs again', async () => {
    const c = await fundedCampaign(ctx, OPEN)
    const inviter = await makeUser(db)
    const invitee = await makeUser(db)
    await invite(inviter, invitee)
    const s = await makeSubmission(db, c, invitee, { countedViews: 1_995 }) // 399 cents; 5% = 19.95
    await accrueEarnings(store, { submissionId: s })
    await db.update(tables.submissions).set({ state: 'final' }).where(eq(tables.submissions.id, s))
    expect((await releaseEarnings(store, { submissionId: s })).referralCents).toBe(19)
    expect((await releaseEarnings(store, { submissionId: s })).referralCents).toBe(0)
    expect(await balanceOf(db, 'creator_available', inviter)).toBe(19)
    expect(await balanceOf(db, 'creator_available', invitee)).toBe(380)
  })

  it('stops for posts submitted more than 90 days after the invitee joined', async () => {
    const c = await fundedCampaign(ctx, OPEN)
    const inviter = await makeUser(db)
    const invitee = await makeUser(db)
    await invite(inviter, invitee, new Date(Date.now() - 91 * DAY))
    const { r } = await earnAndRelease(c, invitee)
    expect(r.referralCents).toBe(0)
    expect(await balanceOf(db, 'creator_available', invitee)).toBe(2_000)
    expect(await balanceOf(db, 'creator_available', inviter)).toBe(0)
  })

  it('takes nothing from a creator nobody invited', async () => {
    const c = await fundedCampaign(ctx, OPEN)
    const creator = await makeUser(db)
    const { r } = await earnAndRelease(c, creator)
    expect(r.referralCents).toBe(0)
    expect(await balanceOf(db, 'creator_available', creator)).toBe(2_000)
  })
})
