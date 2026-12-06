// Member campaigns (owner, 2026-12-06): the member pays one budget; the platform fee comes off it and
// the rest is what clippers can earn. The fee is rounded down to the cent, so the two parts always add up
// to exactly what the member paid. Safe in the browser: import from '@mde/money/member-split'.
import { MoneyError } from './errors'

export type MemberBudgetSplit = { feeCents: number; creatorBudgetCents: number }

/** Split a member's campaign budget into the platform fee (rounded down) and the clipper budget. */
export function splitMemberBudget(budgetCents: number, feeBps: number, minBudgetCents = 0): MemberBudgetSplit {
  if (!Number.isSafeInteger(budgetCents) || budgetCents < 0)
    throw new MoneyError('not_whole_cents', 'The budget must be a whole number of cents')
  if (!Number.isSafeInteger(minBudgetCents) || minBudgetCents < 0)
    throw new MoneyError('not_whole_cents', 'The minimum budget must be a whole number of cents')
  if (!Number.isSafeInteger(feeBps) || feeBps < 0 || feeBps > 10_000)
    throw new MoneyError('not_whole_cents', 'The fee must be whole basis points from 0 to 10,000')
  if (budgetCents === 0 || budgetCents < minBudgetCents)
    throw new MoneyError('below_minimum', 'The budget is below the minimum')
  const feeCents = Number((BigInt(budgetCents) * BigInt(feeBps)) / 10_000n)
  return { feeCents, creatorBudgetCents: budgetCents - feeCents }
}
