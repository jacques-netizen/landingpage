import type { Metadata } from 'next'
import { db } from '@mde/db'
import { MemberFrame } from '@/member/frame'
import { requireMember } from '@/server/member'
import { memberCalls, type MemberCall } from '@/server/member-calls'
import { Headline, Page } from '../campaigns/ui'
import { CallsCalendar, type CallView } from './calendar'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: "Calls | Maison d'Élites", robots: { index: false, follow: false } }

const view = (c: MemberCall): CallView => ({ ...c, startsAt: c.startsAt.toISOString() })

// Calls (owner, 2026-12-07: "a calendar in the platform" for the group coaching calls, instead of emailed
// invites). Members see the calls on a month grid and in a list, and say whether they are joining.
export default async function MemberCallsPage() {
  const { viewer } = await requireMember('/member/calls')
  const now = new Date()
  const { upcoming, calendar } = await memberCalls(db(), viewer.id, now)
  return (
    <MemberFrame active="calls">
      <Page>
        <Headline
          title="Calls"
          em="join the group calls live."
          lead="The group calls for members. Say if you are joining, then join from here when the call starts."
        />
        <CallsCalendar calendar={calendar.map(view)} upcoming={upcoming.map(view)} nowIso={now.toISOString()} />
      </Page>
    </MemberFrame>
  )
}
