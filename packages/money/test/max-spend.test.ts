// Max spend (owner, 2026-12-09: "give me the ability to choose max spend on campaigns", a stop below the
// budget). A campaign with a max spend lets clippers earn that much in total and no more, even when the
// budget holds more; reaching it closes the campaign for new earnings like a used-up budget does. Without
// one, the budget is the only limit. Raising it lets posts earn again; nothing earned is taken back.
import { tables } from '@mde/db'
import { eq } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'
import { accrueEarnings } from '../src'
import { balanceOf, campaign, connect, fundedCampaign, makeSubmission, makeUser, setCountedViews } from './fixtures'

const ctx = connect()
const { db, store } = ctx
afterAll(() => ctx.client.end())

// Budget 100,000 cents, rate 200 per 1,000, no caps, no minimum.
const OPEN = { capPerPostCents: null, capPerCreatorCents: null, minViewsToEarn: 0 }
const maxSpend = (campaignId: string, cents: number | null) =>
  db.update(tables.campaigns).set({ maxSpendCents: cents }).where(eq(tables.campaigns.id, campaignId))

describe('max spend', () => {
  it('stops earnings at the max spend, across posts, and closes for new earnings', async () => {
    const c = await fundedCampaign(ctx, OPEN)
    await maxSpend(c.campaignId, 1_000)
    const a = await makeSubmission(db, c, await makeUser(db), { countedViews: 3_000 }) // 600
    const b = await makeSubmission(db, c, await makeUser(db), { countedViews: 3_000 }) // 600 uncapped
    expect((await accrueEarnings(store, { submissionId: a })).postCents).toBe(600)
    const r = await accrueEarnings(store, { submissionId: b })
    expect(r.postCents).toBe(400)
    expect(r.campaignClosing).toBe(true)
    expect(await balanceOf(db, 'campaign_budget', c.campaignId)).toBe(99_000)
    expect((await campaign(db, c.campaignId)).status).toBe('closing')
  })

  it('raising it lets a post earn again, and lowering it takes nothing back', async () => {
    const c = await fundedCampaign(ctx, OPEN)
    await db.update(tables.campaigns).set({ keepOpen: true }).where(eq(tables.campaigns.id, c.campaignId))
    await maxSpend(c.campaignId, 500)
    const a = await makeSubmission(db, c, await makeUser(db), { countedViews: 10_000 }) // 2,000 uncapped
    expect((await accrueEarnings(store, { submissionId: a })).postCents).toBe(500)
    await maxSpend(c.campaignId, 1_500)
    expect((await accrueEarnings(store, { submissionId: a })).postCents).toBe(1_500)
    await maxSpend(c.campaignId, 300)
    await setCountedViews(db, a, 20_000)
    const again = await accrueEarnings(store, { submissionId: a })
    expect(again.deltaCents).toBe(0)
    expect(again.postCents).toBe(1_500)
  })

  it('the budget still wins when it is smaller, and no max spend means the budget only', async () => {
    const small = await fundedCampaign(ctx, { ...OPEN, budgetCents: 1_000 })
    await maxSpend(small.campaignId, 5_000)
    const a = await makeSubmission(db, small, await makeUser(db), { countedViews: 10_000 })
    expect((await accrueEarnings(store, { submissionId: a })).postCents).toBe(1_000)
    const open = await fundedCampaign(ctx, OPEN)
    const b = await makeSubmission(db, open, await makeUser(db), { countedViews: 10_000 })
    const r = await accrueEarnings(store, { submissionId: b })
    expect(r.postCents).toBe(2_000)
    expect(r.campaignClosing).toBe(false)
  })
})
