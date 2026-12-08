import 'server-only'
import { db, tables } from '@mde/db'
import { eq, sql } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { cache } from 'react'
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

/**
 * A member who is not a clipper sees only the member area (owner, 2026-12-08: a coaching student found
 * the clipping screens confusing: "can his access be just only for that"). True for an active member
 * who is not staff and has never joined a campaign or submitted a post; clippers who are also members
 * keep both. Cached for the request.
 */
const memberOnlyById = cache(async (userId: string): Promise<boolean> => {
  if (!membershipIsActive(await getMembership(userId))) return false
  const [r] = await db().execute<{ clips: boolean }>(sql`
    select (exists(select 1 from campaign_members where creator_id = ${userId})
         or exists(select 1 from submissions where creator_id = ${userId})) as clips`)
  return !r?.clips
})

export async function isMemberOnly(viewer: Viewer | null): Promise<boolean> {
  if (!viewer || viewer.roles.length > 0) return false
  return memberOnlyById(viewer.id)
}

/** On every clipper screen: a member who is not a clipper is sent to the member area instead. */
export async function keepMembersInMemberArea(viewer: Viewer | null) {
  if (await isMemberOnly(viewer)) redirect('/member')
}
