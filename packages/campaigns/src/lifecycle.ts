// The campaign-lifecycle job (03_SYSTEMS.md section 11), every 5 minutes. Closes campaigns whose end
// date has passed or whose budget is used up. Safe to run twice: a closed campaign is skipped.
// Campaigns open by date without a job: a live campaign takes submissions only inside its window.
// Demo campaigns (showcase only) are never closed here; their builder closes them. Nor are campaigns
// staff keep open (owner, 2026-12-01): those close only when staff close them.
import type { Db } from '@mde/db'
import { sql } from 'drizzle-orm'
import { closeCampaign } from './service'

export async function runCampaignLifecycle(db: Db, now = new Date()) {
  const due = await db.execute<{
    id: string
    status: string
    ended: boolean
    budget: string
    capped: boolean
    maxed: boolean
  }>(sql`
    select c.id, c.status, (c.end_at is not null and c.end_at <= ${now.toISOString()}::timestamptz) as ended,
      coalesce((select sum(e.amount_cents) from ledger_entries e join ledger_accounts a on a.id = e.account_id
                where a.kind = 'campaign_budget' and a.owner_id = c.id), 0)::bigint as budget,
      (c.client_budget_cents is not null or c.client_spend_factor > 1) as capped,
      (c.max_spend_cents is not null and c.max_spend_cents <=
        coalesce((select sum(s.earned_cents) from submissions s where s.campaign_id = c.id), 0)) as maxed
    from campaigns c
    where not c.demo and not c.keep_open and (c.status = 'closing'
       or (c.status = 'live' and c.end_at is not null and c.end_at <= ${now.toISOString()}::timestamptz)
       or (c.status = 'live' and exists(select 1 from ledger_transactions t where t.kind = 'campaign_funded' and t.campaign_id = c.id)
           and coalesce((select sum(e.amount_cents) from ledger_entries e join ledger_accounts a on a.id = e.account_id
                         where a.kind = 'campaign_budget' and a.owner_id = c.id), 0) < 1))`)
  let closed = 0
  for (const { id, ended, budget, capped, maxed } of due) {
    // Why, in plain words, for the audit log and the campaign page.
    const reason = ended
      ? 'The end date passed'
      : Number(budget) < 1
        ? 'The budget is used up: clippers have earned all of it'
        : maxed
          ? 'The max spend is reached: raise it on the campaign page, then resume'
          : capped
            ? 'Closed by the old client budget limit (removed 2026-12-02)'
            : 'No more can be earned from the budget'
    await db.transaction(async (tx) => {
      // Re-check under the row lock: another run may have closed it already.
      const rows = await tx.execute<{ status: string }>(sql`select status from campaigns where id = ${id} for update`)
      if (!['live', 'closing'].includes(rows[0]?.status ?? '')) return
      await closeCampaign(tx, null, id, now, reason)
      closed++
    })
  }
  return { closed }
}
