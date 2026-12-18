import 'server-only'
import { env } from '@mde/config'
import type { Viewer } from './viewer'
import { ownerEmails } from './team'
import { currentAddress } from './owner-address'

// Final approval of payouts (owner, 2026-12-02: "the final approval sits with me personally and literally
// only me. My team members can approve, I review, and when I approve it goes through"). Team members
// verify a withdrawal; only this one person can send the money (Whop) or mark it sent. Set in the server's
// environment, so nobody in the admin can make themselves the approver.

export function finalApproverEmail() {
  const e = env().PAYOUT_APPROVER_EMAIL?.trim().toLowerCase()
  return (e && currentAddress(e)) || ownerEmails()[0] || null
}

export function isFinalApprover(viewer: Pick<Viewer, 'email' | 'roles'>) {
  const approver = finalApproverEmail()
  return !!approver && viewer.roles.includes('admin') && viewer.email.trim().toLowerCase() === approver
}

/** "j•••@example.com", for showing who approves without printing the whole address. */
export function maskedApprover() {
  const e = finalApproverEmail()
  if (!e) return null
  const [name, domain] = e.split('@')
  return `${name!.slice(0, 1)}•••@${domain}`
}
