// Keep open (owner, 2026-12-01: "stop the DALU campaign from closing"). A campaign staff keep open is
// never moved to closing when its budget runs out, but clippers still cannot earn past the budget.
import { tables } from '@mde/db'
import { eq } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'
import { accrueEarnings } from '../src'
import { campaign, connect, fundedCampaign, makeSubmission, makeUser } from './fixtures'

const ctx = connect()
const { db, store } = ctx
afterAll(() => ctx.client.end())

const OPEN = { capPerPostCents: null, capPerCreatorCents: null, minViewsToEarn: 0 }

describe('keep open', () => {
  it('stays live when the budget runs out, and earnings stop at the budget', async () => {
    const c = await fundedCampaign(ctx, { ...OPEN, budgetCents: 1_000 })
    await db.update(tables.campaigns).set({ keepOpen: true }).where(eq(tables.campaigns.id, c.campaignId))
    const s = await makeSubmission(db, c, await makeUser(db), { countedViews: 10_000 }) // 2,000 uncapped
    const r = await accrueEarnings(store, { submissionId: s })
    expect(r.postCents).toBe(1_000)
    expect(r.campaignClosing).toBe(false)
    expect((await campaign(db, c.campaignId)).status).toBe('live')
  })

  it('a campaign not kept open closes as before', async () => {
    const c = await fundedCampaign(ctx, { ...OPEN, budgetCents: 1_000 })
    const s = await makeSubmission(db, c, await makeUser(db), { countedViews: 10_000 })
    expect((await accrueEarnings(store, { submissionId: s })).campaignClosing).toBe(true)
    expect((await campaign(db, c.campaignId)).status).toBe('closing')
  })
})
