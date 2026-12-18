// The owner's account moved to the company address (owner, 2026-12-18). The server settings may still
// name the old address; the owner must stay owner and the only final approver.
import { beforeAll, describe, expect, it } from 'vitest'

let team: typeof import('@/server/team')
let approver: typeof import('@/server/payout-approver')
beforeAll(async () => {
  process.env.ADMIN_EMAIL = 'JacquesAmoako@hotmail.be, other@example.com'
  process.env.PAYOUT_APPROVER_EMAIL = 'jacquesamoako@hotmail.be'
  team = await import('@/server/team')
  approver = await import('@/server/payout-approver')
})

describe('the moved owner address', () => {
  it('reads the old address in the settings as the new one', () => {
    expect(team.ownerEmails()).toEqual(['jacques@maisondelitesagency.com', 'other@example.com'])
    expect(approver.finalApproverEmail()).toBe('jacques@maisondelitesagency.com')
  })
  it('makes only the new address the final approver', () => {
    expect(approver.isFinalApprover({ email: 'jacques@maisondelitesagency.com', roles: ['admin'] })).toBe(true)
    expect(approver.isFinalApprover({ email: 'jacquesamoako@hotmail.be', roles: ['admin'] })).toBe(false)
    expect(approver.isFinalApprover({ email: 'other@example.com', roles: ['admin'] })).toBe(false)
  })
})
