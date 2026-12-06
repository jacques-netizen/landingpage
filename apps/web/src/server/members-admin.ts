import 'server-only'
import { notify, tables, writeAudit, type Db } from '@mde/db'
import { desc, eq, ilike, or } from 'drizzle-orm'
import { z } from 'zod'

// Staff add and remove members by hand (owner, 2026-12-06: without Whop set up, staff add members).
// Admin and finance only, checked by the caller. Every grant and removal is audited and tells the member
// in the app and by email (the email is sent from the notification row by the worker).

export class MemberAdminError extends Error {}

const emailSchema = z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254))
const noteSchema = z.string().trim().max(500)

export const NO_ACCOUNT = 'No account uses this email. Ask them to create an account first, then add them.'

export async function listMembers(d: Db, q?: string) {
  const term = (q ?? '').trim().slice(0, 120)
  const m = tables.memberships
  const u = tables.users
  return d
    .select({
      userId: m.userId,
      email: u.email,
      name: u.name,
      username: u.username,
      status: m.status,
      source: m.source,
      since: m.createdAt,
      periodEnd: m.currentPeriodEnd,
      note: m.note,
    })
    .from(m)
    .innerJoin(u, eq(u.id, m.userId))
    .where(
      term
        ? or(
            ilike(u.email, `%${escapeLike(term)}%`),
            ilike(u.name, `%${escapeLike(term)}%`),
            ilike(u.username, `%${escapeLike(term)}%`),
          )
        : undefined,
    )
    .orderBy(desc(m.createdAt))
    .limit(500)
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`)

/**
 * Make someone a member. They need an account already (simplest correct rule: a membership row needs a
 * user to belong to). A cancelled membership is switched back on as a staff grant with no end date.
 */
export async function grantMembership(d: Db, staffId: string, input: { email: unknown; note?: unknown }) {
  const email = emailSchema.safeParse(input.email)
  if (!email.success) throw new MemberAdminError('Enter an email address, like name@example.com.')
  const note = noteSchema.safeParse(input.note ?? '')
  if (!note.success) throw new MemberAdminError('Keep the note under 500 characters.')
  return d.transaction(async (tx) => {
    const [user] = await tx.select().from(tables.users).where(eq(tables.users.email, email.data))
    if (!user || user.status === 'closed') throw new MemberAdminError(NO_ACCOUNT)
    const [had] = await tx.select().from(tables.memberships).where(eq(tables.memberships.userId, user.id)).for('update')
    if (had && had.status !== 'cancelled') throw new MemberAdminError(`${email.data} is already a member.`)
    const values = {
      status: 'active',
      source: 'staff',
      grantedBy: staffId,
      note: note.data || null,
      currentPeriodEnd: null,
      updatedAt: new Date(),
    }
    if (had) await tx.update(tables.memberships).set(values).where(eq(tables.memberships.userId, user.id))
    else await tx.insert(tables.memberships).values({ userId: user.id, ...values })
    await writeAudit(tx, {
      actorId: staffId,
      action: 'member.grant',
      entity: 'user',
      entityId: user.id,
      before: had ? { status: had.status, source: had.source } : null,
      after: { status: 'active', source: 'staff', email: email.data, note: note.data || null },
    })
    await notify(tx, user.id, 'membership', {
      title: 'Your membership is active',
      body: 'You can open the modules, start your own campaigns and see the coaching options now.',
      link: '/member',
    })
    return { userId: user.id, email: email.data }
  })
}

/** End someone's membership: status cancelled. Their account stays as it is. */
export async function removeMembership(d: Db, staffId: string, userId: string) {
  return d.transaction(async (tx) => {
    const [had] = await tx.select().from(tables.memberships).where(eq(tables.memberships.userId, userId)).for('update')
    if (!had) throw new MemberAdminError('This person is not a member.')
    if (had.status === 'cancelled') throw new MemberAdminError('This membership has already ended.')
    await tx
      .update(tables.memberships)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(eq(tables.memberships.userId, userId))
    await writeAudit(tx, {
      actorId: staffId,
      action: 'member.remove',
      entity: 'user',
      entityId: userId,
      before: { status: had.status, source: had.source },
      after: { status: 'cancelled' },
    })
    await notify(tx, userId, 'membership', {
      title: 'Your membership has ended',
      body: 'You no longer have access to the member area. You can join again at any time.',
      link: '/join',
    })
  })
}
