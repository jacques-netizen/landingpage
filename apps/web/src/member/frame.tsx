import type { ReactNode } from 'react'
import { cookies } from 'next/headers'
import { readThemeCookie, THEME_COOKIE } from '@/designed/themes'
import { MemberFrameView, type MemberSection } from './frame-view'

// The member area's frame. Contract used by every page under /member:
//   <MemberFrame active="home" | "modules" | "campaigns" | "calls" | "coaching">{children}</MemberFrame>
// The same glass frame and menu style as the app (AppFrame), with the member menu. It reads the app's
// theme cookie itself, so pages only pass the section. Client components (error screens) use
// MemberFrameView from ./frame-view with the theme read from document.cookie.
export type { MemberSection } from './frame-view'

export async function MemberFrame({ active, children }: { active: MemberSection | null; children: ReactNode }) {
  const theme = readThemeCookie((await cookies()).get(THEME_COOKIE)?.value)
  return (
    <MemberFrameView theme={theme} active={active}>
      {children}
    </MemberFrameView>
  )
}
