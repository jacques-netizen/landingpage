// Member campaign split (owner, 2026-12-06): the platform fee comes OFF the budget the member pays,
// rounded down to the cent; the rest is the clipper budget. Written before the implementation.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { MoneyError, splitMemberBudget } from '../src'

const MIN = 50_000 // $500

function code(f: () => unknown): string | null {
  try {
    f()
    return null
  } catch (e) {
    return e instanceof MoneyError ? e.code : 'other'
  }
}

describe('splitMemberBudget', () => {
  it('takes 20% off a $500 budget', () => {
    expect(splitMemberBudget(50_000, 2_000, MIN)).toEqual({ feeCents: 10_000, creatorBudgetCents: 40_000 })
  })

  it('takes 20% off a $1,234.56 budget, rounding the fee down', () => {
    // 123,456 * 2,000 / 10,000 = 24,691.2 -> 24,691
    expect(splitMemberBudget(123_456, 2_000, MIN)).toEqual({ feeCents: 24_691, creatorBudgetCents: 98_765 })
  })

  it('rounds a fee of exactly half a cent down, never up', () => {
    // 50,005 * 1,000 / 10,000 = 5,000.5 -> 5,000
    expect(splitMemberBudget(50_005, 1_000, MIN)).toEqual({ feeCents: 5_000, creatorBudgetCents: 45_005 })
    // 50,009 * 2,000 / 10,000 = 10,001.8 -> 10,001
    expect(splitMemberBudget(50_009, 2_000, MIN)).toEqual({ feeCents: 10_001, creatorBudgetCents: 40_008 })
  })

  it('handles a zero fee and a full fee', () => {
    expect(splitMemberBudget(50_000, 0, MIN)).toEqual({ feeCents: 0, creatorBudgetCents: 50_000 })
    expect(splitMemberBudget(50_000, 10_000, MIN)).toEqual({ feeCents: 50_000, creatorBudgetCents: 0 })
  })

  it('accepts a budget exactly at the minimum', () => {
    expect(splitMemberBudget(MIN, 2_000, MIN).feeCents).toBe(10_000)
  })

  it('rejects a budget below the minimum', () => {
    expect(code(() => splitMemberBudget(MIN - 1, 2_000, MIN))).toBe('below_minimum')
    expect(code(() => splitMemberBudget(0, 2_000, MIN))).toBe('below_minimum')
  })

  it('rejects a zero budget even with no minimum', () => {
    expect(code(() => splitMemberBudget(0, 2_000, 0))).toBe('below_minimum')
  })

  it('rejects fractions of a cent, negatives and unsafe numbers', () => {
    expect(code(() => splitMemberBudget(50_000.5, 2_000, MIN))).toBe('not_whole_cents')
    expect(code(() => splitMemberBudget(500.0001 * 100, 2_000, MIN))).toBe('not_whole_cents')
    expect(code(() => splitMemberBudget(-50_000, 2_000, MIN))).toBe('not_whole_cents')
    expect(code(() => splitMemberBudget(Number.NaN, 2_000, MIN))).toBe('not_whole_cents')
    expect(code(() => splitMemberBudget(Number.POSITIVE_INFINITY, 2_000, MIN))).toBe('not_whole_cents')
    expect(code(() => splitMemberBudget(2 ** 60, 2_000, MIN))).toBe('not_whole_cents')
  })

  it('rejects a fee that is not whole basis points between 0 and 10,000', () => {
    expect(code(() => splitMemberBudget(50_000, 20.5, MIN))).toBe('not_whole_cents')
    expect(code(() => splitMemberBudget(50_000, -1, MIN))).toBe('not_whole_cents')
    expect(code(() => splitMemberBudget(50_000, 10_001, MIN))).toBe('not_whole_cents')
  })

  it('rejects a minimum that is not whole cents', () => {
    expect(code(() => splitMemberBudget(50_000, 2_000, 499.5))).toBe('not_whole_cents')
  })

  it('always sums to the budget, in whole cents, with the fee rounded down', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_000_000_000_00 }), fc.integer({ min: 0, max: 10_000 }), (budget, bps) => {
        const r = splitMemberBudget(budget, bps, 0)
        const exact = BigInt(budget) * BigInt(bps)
        return (
          Number.isSafeInteger(r.feeCents) &&
          Number.isSafeInteger(r.creatorBudgetCents) &&
          r.feeCents + r.creatorBudgetCents === budget &&
          r.feeCents >= 0 &&
          r.creatorBudgetCents >= 0 &&
          BigInt(r.feeCents) * 10_000n <= exact &&
          exact < (BigInt(r.feeCents) + 1n) * 10_000n
        )
      }),
      { numRuns: 10_000 },
    )
  })
})
