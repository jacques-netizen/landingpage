import 'server-only'
import { db, tables } from '@mde/db'
import { eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { getViewer, type Viewer } from './viewer'

// Members (owner, 2026-12-06): a signed-in user with an active membership row, from Whop or granted by
// staff. Staff can open the member area without one, to check it.

export type Membership = typeof tables.memberships.$inferSelect

export async function getMembership(userId: string): Promise<Membership | null> {
  const [m] = await db().select().from(tables.memberships).where(eq(tables.memberships.userId, userId))
  return m ?? null
}

/** Active means paid up or granted by staff. past_due keeps access while Whop retries the card. */
export function membershipIsActive(m: Membership | null): boolean {
  return !!m && (m.status === 'active' || m.status === 'past_due')
}

export type Member = { viewer: Viewer; membership: Membership | null; isStaff: boolean }

/**
 * For every page and server action under /member: the member, or a redirect. Signed out goes to sign
 * in and comes back; signed in without a membership goes to /join.
 */
export async function requireMember(next = '/member'): Promise<Member> {
  const viewer = await getViewer()
  if (!viewer) redirect(`/sign-in?next=${encodeURIComponent(next)}`)
  const membership = await getMembership(viewer.id)
  const isStaff = viewer.roles.length > 0
  if (!membershipIsActive(membership) && !isStaff)
    redirect(next === '/member' ? '/join' : `/join?next=${encodeURIComponent(next)}`)
  return { viewer, membership, isStaff }
}
