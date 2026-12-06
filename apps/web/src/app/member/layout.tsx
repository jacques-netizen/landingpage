import type { Metadata } from 'next'
import { headers } from 'next/headers'
import type { ReactNode } from 'react'
import { memberNext } from '@/member/progress'
import { requireMember } from '@/server/member'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: "Members | Maison d'Élites",
  robots: { index: false, follow: false },
}

// The member area (owner, 2026-12-06). Members only: signed out goes to sign in, signed in without a
// membership goes to /join, both coming back to the page asked for (the proxy passes its path on).
// Every page and server action below checks again with requireMember itself.
export default async function MemberLayout({ children }: { children: ReactNode }) {
  await requireMember(memberNext((await headers()).get('x-mde-member-path')))
  return children
}
