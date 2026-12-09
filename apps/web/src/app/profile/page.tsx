import type { Metadata } from 'next'
import { db, tables } from '@mde/db'
import { eq } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { env } from '@mde/config'
import { formatDollars } from '@mde/money/dollars'
import { AppFrame } from '@/components/app-frame'
import { referralSummary } from '@/server/referrals'
import { ReferralPanel } from './referral-panel'
import { MemberFrame } from '@/member/frame'
import { isMemberOnly } from '@/server/member'
import { AppHeading } from '@/components/app-ui'
import { readThemeCookie, THEME_COOKIE } from '@/designed/themes'
import { getViewer } from '@/server/viewer'
import { ProfileForms } from './profile-forms'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: "Profile | Maison d'Élites" }

// The creator's profile: picture, username, Discord username and password (owner request,
// 2026-10-07). Not in the mockups, so it is built in the app screens' style.
export default async function ProfilePage() {
  const viewer = await getViewer()
  if (!viewer) redirect('/sign-in?next=/profile')
  const theme = readThemeCookie((await cookies()).get(THEME_COOKIE)?.value)
  const [u] = await db()
    .select({
      username: tables.users.username,
      discord: tables.users.discordUsername,
      image: tables.users.image,
      hasPassword: tables.users.passwordHash,
    })
    .from(tables.users)
    .where(eq(tables.users.id, viewer.id))
  // A member who is not a clipper keeps the member menu here (owner, 2026-12-08).
  const memberOnly = await isMemberOnly(viewer)
  const ref = memberOnly ? null : await referralSummary(viewer.id)
  const day = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
  const body = (
    <>
      <AppHeading title="Profile" lead="How staff and other creators see you." />
      <ProfileForms
        email={viewer.email}
        username={u?.username ?? ''}
        discord={u?.discord ?? ''}
        image={u?.image ?? null}
        hasPassword={!!u?.hasPassword}
      />
      {ref ? (
        <ReferralPanel
          link={`${env().APP_URL.replace(/\/$/, '')}/invite/${ref.code}`}
          invited={ref.invited}
          earned={formatDollars(ref.earnedCents)}
          sharePercent={ref.sharePercent}
          days={ref.days}
          invitedBy={ref.invitedBy ? (ref.invitedBy.username ? `@${ref.invitedBy.username}` : 'another clipper') : null}
          inWindowUntil={ref.inWindowUntil && ref.inWindowUntil > new Date() ? day.format(ref.inWindowUntil) : null}
        />
      ) : null}
    </>
  )
  return memberOnly ? (
    <MemberFrame active={'profile'}>{body}</MemberFrame>
  ) : (
    <AppFrame theme={theme} active="home" signedIn>
      {body}
    </AppFrame>
  )
}
