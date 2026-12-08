'use server'

import { db, tables, writeAudit } from '@mde/db'
import { formatDollars, parseDollarsToCents } from '@mde/money/dollars'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { requireStaff } from '@/server/guard'
import { isId } from '@/server/input'

export type MaxSpendResult = { ok: true; message: string } | { ok: false; error: string }

/**
 * Max spend (owner, 2026-12-09: "give me the ability to choose max spend on campaigns"): the most
 * clippers can earn on the campaign in total, a stop below its budget. Empty removes it, so the budget
 * is the only limit again. Finance and admins only; audited. No money moves here: the engine reads it
 * the next time a post's earnings are counted.
 */
export async function setMaxSpendAction(campaignId: string, input: string): Promise<MaxSpendResult> {
  if (!isId(campaignId)) return { ok: false, error: 'This campaign was not found.' }
  const viewer = await requireStaff('money', `/admin/campaigns/${campaignId}`)
  let cents: number | null = null
  if (typeof input !== 'string' || input.length > 20) return { ok: false, error: 'Enter an amount in dollars.' }
  if (input.trim()) {
    const parsed = parseDollarsToCents(input)
    if (!parsed.ok) return { ok: false, error: parsed.message }
    if (parsed.cents <= 0) return { ok: false, error: 'Enter an amount above $0, or leave it empty for no max.' }
    cents = parsed.cents
  }
  const d = db()
  const [before] = await d
    .select({ max: tables.campaigns.maxSpendCents, budget: tables.campaigns.budgetCents })
    .from(tables.campaigns)
    .where(eq(tables.campaigns.id, campaignId))
  if (!before) return { ok: false, error: 'This campaign was not found.' }
  if (cents !== null && cents > before.budget)
    return {
      ok: false,
      error: `The max spend cannot be above the budget of ${formatDollars(before.budget)}. Raise the budget first.`,
    }
  await d.transaction(async (tx) => {
    await tx.update(tables.campaigns).set({ maxSpendCents: cents }).where(eq(tables.campaigns.id, campaignId))
    await writeAudit(tx, {
      actorId: viewer.id,
      action: 'campaign.max_spend',
      entity: 'campaign',
      entityId: campaignId,
      before: { maxSpendCents: before.max },
      after: { maxSpendCents: cents },
    })
  })
  revalidatePath(`/admin/campaigns/${campaignId}`)
  return {
    ok: true,
    message:
      cents === null
        ? 'No max spend. Clippers can earn up to the campaign budget.'
        : `Max spend set to ${formatDollars(cents)}. Clippers stop earning once the campaign has paid that in total.`,
  }
}
