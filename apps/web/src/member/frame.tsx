import type { ReactNode } from 'react'
import { cookies } from 'next/headers'
import { readThemeCookie, THEME_COOKIE } from '@/designed/themes'
import { isMemberOnly } from '@/server/member'
import { getViewer } from '@/server/viewer'
import { MemberFrameView, type MemberSection } from './frame-view'

// The member area's frame. Contract used by every page under /member:
//   <MemberFrame active="home" | "modules" | "campaigns" | "calls" | "coaching">{children}</MemberFrame>
// The same glass frame and menu style as the app (AppFrame), with the member menu. It reads the app's
// theme cookie itself, so pages only pass the section. Client components (error screens) use
// MemberFrameView from ./frame-view with the theme read from document.cookie.
export type { MemberSection } from './frame-view'

export async function MemberFrame({
  active,
  children,
}: {
  active: MemberSection | 'profile' | null
  children: ReactNode
}) {
  const theme = readThemeCookie((await cookies()).get(THEME_COOKIE)?.value)
  // Staff and members who also clip keep the link to the clipper app.
  const clipper = !(await isMemberOnly(await getViewer()))
  return (
    <MemberFrameView theme={theme} active={active} clipper={clipper}>
      {children}
    </MemberFrameView>
  )
}
