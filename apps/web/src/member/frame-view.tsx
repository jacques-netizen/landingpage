import type { ReactNode } from 'react'
import { signOutAction } from '@/app/(auth)/actions'
import type { ThemeName } from '@/designed/themes'

// The member area's frame, drawn exactly like the app's (components/app-frame.tsx and app-menu.tsx): the
// themed page, the glass frame and the left column menu, with the member menu in it. No server-only
// imports, so error screens (client components) can draw it too; pages use <MemberFrame> from frame.tsx,
// which reads the theme cookie.
export type MemberSection = 'home' | 'modules' | 'campaigns' | 'calls' | 'coaching'

type Item = readonly [MemberSection | 'earn' | 'profile', string, string]

const MAIN: Item[] = [
  ['home', 'Home', '/member'],
  ['modules', 'Modules', '/member/modules'],
  ['campaigns', 'Campaigns', '/member/campaigns'],
  ['calls', 'Calls', '/member/calls'],
  ['coaching', 'Coaching', '/member/coaching'],
]
// "Earn as a clipper" shows only to members who already clip (owner, 2026-12-08: a coaching student
// found the clipping screens confusing); other members see the member area only.
const PROFILE: Item = ['profile', 'Profile and password', '/profile']
const EARN: Item = ['earn', 'Earn as a clipper', '/campaigns']

function MemberMenu({ active, clipper }: { active: MemberSection | 'profile' | null; clipper: boolean }) {
  const OTHER = clipper ? [PROFILE, EARN] : [PROFILE]
  const link = ([key, label, href]: Item) => (
    <a
      key={key}
      href={href}
      aria-current={active === key ? 'page' : undefined}
      className="flex h-[42px] items-center rounded-[12px] px-[14px] text-[14px] font-semibold no-underline"
      style={{
        background: active === key ? 'rgba(216,197,143,0.2)' : 'transparent',
        color: active === key ? 'var(--t-accent-ink)' : 'var(--t-muted)',
      }}
    >
      {label}
    </a>
  )
  return (
    <>
      <a href="/member" className="mx-[6px] mt-1 mb-[22px] block max-sm:mb-3 max-sm:basis-full">
        <img
          src="/designed/logo-nav-clear.png"
          alt="Maison d'Élites"
          className="block h-6 w-auto max-w-full object-contain object-left"
          style={{ filter: 'var(--t-logo-filter)' }}
        />
      </a>
      {MAIN.map(link)}
      <span
        aria-hidden
        className="mx-[6px] my-3 block h-px bg-[var(--t-hair)] max-sm:mx-1 max-sm:my-0 max-sm:h-auto max-sm:w-px"
      />
      {OTHER.map(link)}
      <form action={signOutAction} className="mt-auto pt-3 max-sm:mt-0 max-sm:pt-0">
        <button
          type="submit"
          className="flex h-[42px] w-full cursor-pointer items-center rounded-[12px] border-0 bg-transparent px-[14px] text-left font-app text-[14px] font-semibold text-[var(--t-muted)] hover:text-[var(--t-text)]"
        >
          Sign out
        </button>
      </form>
    </>
  )
}

export function MemberFrameView({
  theme,
  active,
  clipper = false,
  children,
}: {
  theme: ThemeName
  active: MemberSection | 'profile' | null
  /** The member also clips, so the menu links to the clipper app. */
  clipper?: boolean
  children: ReactNode
}) {
  return (
    <div
      data-theme={theme === 'light' ? 'glass' : 'dark'}
      data-member-section={active ?? ''}
      className="box-border min-h-screen px-6 pt-10 pb-24 font-app text-[var(--t-text)] max-sm:px-3 max-sm:pt-4"
      style={{ background: 'var(--t-page)' }}
    >
      <div className="mx-auto box-border flex max-w-[1240px] gap-4 rounded-[38px] border border-solid border-[var(--t-glass-line)] bg-[var(--t-glass-bg)] p-4 shadow-[0_40px_100px_rgba(0,0,0,0.5)] backdrop-blur-[20px] max-sm:flex-col max-sm:rounded-[28px] max-sm:p-[10px]">
        <nav
          aria-label="Member menu"
          className="box-border flex w-[220px] flex-none flex-col gap-[6px] rounded-[26px] border border-solid border-[var(--t-hair)] bg-[var(--t-side)] px-4 py-[22px] max-sm:w-auto max-sm:flex-row max-sm:flex-wrap max-sm:rounded-[22px]"
        >
          <MemberMenu active={active} clipper={clipper} />
        </nav>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  )
}

/** The theme from the browser's cookie, for client components (error screens). */
export function themeFromDocument(cookieName: string): string | undefined {
  return typeof document === 'undefined' ? undefined : document.cookie.match(new RegExp(`${cookieName}=(\\w+)`))?.[1]
}
