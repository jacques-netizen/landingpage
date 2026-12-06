import type { ReactNode } from 'react'

// The member area's frame. Contract used by every page under /member:
//   <MemberFrame active="home" | "modules" | "campaigns" | "coaching">{children}</MemberFrame>
// Placeholder until the accounts work replaces the inside; the props do not change.
export type MemberSection = 'home' | 'modules' | 'campaigns' | 'coaching'

export function MemberFrame({ active, children }: { active: MemberSection | null; children: ReactNode }) {
  return (
    <div data-member-section={active ?? ''} className="min-h-screen">
      <main>{children}</main>
    </div>
  )
}
