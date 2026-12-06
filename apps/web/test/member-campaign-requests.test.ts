// Member campaign forms, words and Whop money parsing (owner, 2026-12-06). Pure, no database.
import { describe, expect, it } from 'vitest'
import { campaignFormSchema, largeFormSchema, splitLine, statusLabel } from '@/member/campaign-requests'
import { centsToDecimal, ourMembershipStatus, whopMoneyCents } from '@/server/member-billing'

const form = (over: Record<string, unknown> = {}) => ({
  title: 'Launch',
  brief: 'Clip it.',
  contentUrl: 'https://example.com/a',
  platforms: ['tiktok'],
  budgetCents: '500',
  rateCentsPer1000: '',
  ...over,
})

describe('the split shown to members', () => {
  it('reads exactly as the brief says', () => {
    expect(splitLine(50_000, 2000, 50_000)).toBe('Budget $500. Platform fee (20%) $100. Paid to clippers $400.')
    expect(splitLine(123_456, 2000, 50_000)).toBe(
      'Budget $1,234.56. Platform fee (20%) $246.91. Paid to clippers $987.65.',
    )
    expect(splitLine(49_999, 2000, 50_000)).toBeNull()
  })
})

describe('the campaign form', () => {
  const schema = campaignFormSchema(50_000)
  it('turns dollars into whole cents and keeps an empty rate empty', () => {
    const r = schema.parse(form({ budgetCents: '1,234.56', rateCentsPer1000: '1.25' }))
    expect(r.budgetCents).toBe(123_456)
    expect(r.rateCentsPer1000).toBe(125)
    expect(schema.parse(form()).rateCentsPer1000).toBeNull()
  })
  it('refuses a budget under the minimum, fractions of a cent, no platform and a non https link', () => {
    expect(schema.safeParse(form({ budgetCents: '499.99' })).success).toBe(false)
    expect(schema.safeParse(form({ budgetCents: '500.001' })).success).toBe(false)
    expect(schema.safeParse(form({ budgetCents: '-500' })).success).toBe(false)
    expect(schema.safeParse(form({ platforms: [] })).success).toBe(false)
    expect(schema.safeParse(form({ platforms: ['myspace'] })).success).toBe(false)
    expect(schema.safeParse(form({ contentUrl: 'http://example.com' })).success).toBe(false)
    expect(schema.safeParse(form({ contentUrl: 'javascript:alert(1)' })).success).toBe(false)
  })
  it('takes an optional https link on the done-for-you form', () => {
    const base = { company: 'Acme', goal: 'Grow', budgetRange: '$5k', contact: '555', link: '' }
    expect(largeFormSchema.safeParse(base).success).toBe(true)
    expect(largeFormSchema.safeParse({ ...base, link: 'ftp://x.com' }).success).toBe(false)
    expect(largeFormSchema.safeParse({ ...base, company: '' }).success).toBe(false)
  })
})

describe('status words', () => {
  it('uses the plain labels', () => {
    expect(
      ['draft', 'awaiting_payment', 'paid', 'approved', 'live', 'rejected', 'refunded'].map(
        (s) => statusLabel(s).label,
      ),
    ).toEqual(['Draft', 'Waiting for payment', 'Paid, in review', 'Approved', 'Live', 'Not approved', 'Refunded'])
  })
})

describe('Whop money and status', () => {
  it('reads money objects and plain numbers as whole cents, with string maths', () => {
    expect(whopMoneyCents({ amount: '500.00', currency: 'usd', decimals: 2 })).toEqual({
      cents: 50_000,
      currency: 'usd',
    })
    expect(whopMoneyCents({ amount: '0.1', currency: 'USD' })).toEqual({ cents: 10, currency: 'usd' })
    expect(whopMoneyCents(750.5, 'usd')).toEqual({ cents: 75_050, currency: 'usd' })
    expect(whopMoneyCents(0.1 + 0.2, 'usd')).toBeNull() // 0.30000000000000004 is not whole cents
    expect(whopMoneyCents({ amount: '-5.00', currency: 'usd' })).toBeNull()
    expect(whopMoneyCents({ amount: '5.00' })).toBeNull()
    expect(whopMoneyCents(null, 'usd')).toBeNull()
  })
  it('writes cents as Whop prices', () => {
    expect(centsToDecimal(50_000)).toBe('500.00')
    expect(centsToDecimal(5)).toBe('0.05')
    expect(() => centsToDecimal(1.5)).toThrow()
  })
  it('maps Whop membership statuses', () => {
    expect(ourMembershipStatus('trialing')).toBe('active')
    expect(ourMembershipStatus('past_due')).toBe('past_due')
    expect(ourMembershipStatus('expired')).toBe('cancelled')
    expect(ourMembershipStatus('drafted')).toBeNull()
  })
})
