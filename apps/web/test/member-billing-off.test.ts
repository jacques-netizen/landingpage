// Member billing switched off (code review, 2026-12-06): production has the Whop key, company and
// webhook secret for payouts but no member plan. A signed membership or payment event must do nothing.
import { describe, expect, it } from 'vitest'

process.env.WHOP_WEBHOOK_SECRET = 'ws_dGVzdC1zZWNyZXQtZm9yLW1lbWJlci1iaWxsaW5nLW9mZg=='
process.env.WHOP_API_KEY = 'test_key_never_used'
process.env.WHOP_COMPANY_ID = 'biz_test'
delete process.env.WHOP_MEMBER_PLAN_ID

describe('member billing switched off', () => {
  it('ignores membership and payment events without touching the database', async () => {
    const { handleMemberBillingEvent, membershipCheckoutEnabled, campaignCardPaymentEnabled } =
      await import('@/server/member-billing')
    expect(membershipCheckoutEnabled()).toBe(false)
    expect(campaignCardPaymentEnabled()).toBe(false)
    const user = '00000000-0000-4000-8000-000000000001'
    for (const event of [
      { type: 'membership.activated', data: { id: 'mem_X', status: 'active', metadata: { user_id: user } } },
      {
        type: 'membership.activated',
        data: { id: 'mem_Y', status: 'active', variant_id: 'plan_any', metadata: { user_id: user } },
      },
      { type: 'membership.updated', data: { id: 'mem_X', status: 'active', metadata: { user_id: user } } },
      {
        type: 'payment.succeeded',
        data: { id: 'pay_X', status: 'paid', total: { amount: '500.00', currency: 'usd' } },
      },
      { type: 'payment.failed', data: { id: 'pay_Y', membership_id: 'mem_X' } },
    ])
      expect(await handleMemberBillingEvent(event)).toBe('ignored')
  })
})
