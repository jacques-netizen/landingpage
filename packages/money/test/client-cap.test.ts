// Owner rule (2026-12-02, replacing the 2026-11-06 client cap): clippers can earn the campaign budget set
// internally, nothing else. The client budget and the spend factor only change what the client's report
// shows; they never stop clippers earning or close the campaign. ("They can earn the budget that we set
// internally, that's it.") The DALU campaign had stopped counting earnings at its client budget.
import { tables } from '@mde/db'
import { eq } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'
import { accrueEarnings } from '../src'
import { balanceOf, campaign, connect, fundedCampaign, makeSubmission, makeUser, submission } from './fixtures'

const ctx = connect()
const { db, store } = ctx
afterAll(() => ctx.client.end())

// Budget 100,000 cents, rate 200 per 1,000, no caps, no minimum.
const OPEN = { capPerPostCents: null, capPerCreatorCents: null, minViewsToEarn: 0 }

async function clientCap(campaignId: string, clientBudgetCents: number | null, clientSpendFactor: number) {
  await db
    .update(tables.campaigns)
    .set({ clientBudgetCents, clientSpendFactor })
    .where(eq(tables.campaigns.id, campaignId))
}

describe('clippers earn the internal campaign budget', () => {
  it('ignores the client budget and spend factor', async () => {
    const c = await fundedCampaign(ctx, OPEN)
    // The client sees $5.00 at twice what clippers earn; clippers still earn by the campaign budget.
    await clientCap(c.campaignId, 500, 2)
    const a = await makeSubmission(db, c, await makeUser(db), { countedViews: 10_000 }) // 2,000
    const b = await makeSubmission(db, c, await makeUser(db), { countedViews: 10_000 }) // 2,000
    expect((await accrueEarnings(store, { submissionId: a })).postCents).toBe(2_000)
    const r = await accrueEarnings(store, { submissionId: b })
    expect(r.postCents).toBe(2_000)
    expect(r.campaignClosing).toBe(false)
    expect((await submission(db, b)).earnedCents).toBe(2_000)
    expect(await balanceOf(db, 'campaign_budget', c.campaignId)).toBe(96_000)
    expect((await campaign(db, c.campaignId)).status).toBe('live')
  })

  it('still stops at the campaign budget, and closes then', async () => {
    const c = await fundedCampaign(ctx, { ...OPEN, budgetCents: 1_000 })
    await clientCap(c.campaignId, 100_000, 1)
    const a = await makeSubmission(db, c, await makeUser(db), { countedViews: 10_000 }) // 2,000 uncapped
    const r = await accrueEarnings(store, { submissionId: a })
    expect(r.postCents).toBe(1_000)
    expect(r.campaignClosing).toBe(true)
  })

  it('a post held back by the old client cap earns its full amount on the next check', async () => {
    const c = await fundedCampaign(ctx, OPEN)
    await clientCap(c.campaignId, 1_000, 2)
    const a = await makeSubmission(db, c, await makeUser(db), { countedViews: 10_000 })
    // As if the old rule had held it at 500 cents.
    expect((await accrueEarnings(store, { submissionId: a })).postCents).toBe(2_000)
    expect((await accrueEarnings(store, { submissionId: a })).deltaCents).toBe(0)
  })
})
