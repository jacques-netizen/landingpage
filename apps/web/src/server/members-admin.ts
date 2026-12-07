import 'server-only'
import { env } from '@mde/config'
import { notify, tables, writeAudit, type Db, type DbOrTx } from '@mde/db'
import { desc, eq, ilike, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { USERNAME_RULE } from './passwords'

// Staff add and remove members by hand (owner, 2026-12-06: without Whop set up, staff add members).
// Admin and finance only, checked by the caller. Every grant and removal is audited and tells the member
// in the app and by email (the email is sent from the notification row by the worker).

export class MemberAdminError extends Error {}

const emailSchema = z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254))
const noteSchema = z.string().trim().max(500)

export const CLOSED_ACCOUNT = 'The account with this email is closed, so it cannot be made a member.'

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
 * A username for an account staff create, from the email's local part (owner, 2026-12-07). Follows
 * USERNAME_RULE, leaving out any +tag; a taken name gets a number on the end (anna, anna2, anna3 ...). The person can change it
 * on their profile.
 */
export async function freeUsername(d: DbOrTx, email: string) {
  let base = (email.split('@')[0] ?? '')
    .split('+')[0]!
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .replace(/^[._]+/, '')
    .slice(0, 20)
  if (!USERNAME_RULE.test(base)) base = 'member'
  for (let i = 1; i <= 200; i++) {
    const suffix = i === 1 ? '' : String(i)
    const name = base.slice(0, 20 - suffix.length) + suffix
    const [taken] = await d.execute(sql`select 1 from users where username = ${name} limit 1`)
    if (!taken) return name
  }
  return `member${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`
}

/** The one email a person gets when staff make their account (sent from the notification row). */
export function accountMadeNotice() {
  const base = env().APP_URL.replace(/\/$/, '')
  return {
    title: 'An account has been made for you',
    body:
      'An account has been made for you with this email, and it has member access. ' +
      'To get in, go to the sign-in page, enter this email and choose "Email me a sign-in link". ' +
      `Once you are in, you can set your own password on your profile at ${base}/profile.`,
    link: '/sign-in?next=/member',
  }
}

/**
 * Make someone a member. With no account for the email, the account is made here too (owner, 2026-12-07:
 * "just make one for him and allow him to change his password afterwards"): no password, terms not
 * accepted, and one email telling them how to sign in with an emailed link. A cancelled membership is
 * switched back on as a staff grant with no end date.
 */
export async function grantMembership(d: Db, staffId: string, input: { email: unknown; note?: unknown }) {
  const email = emailSchema.safeParse(input.email)
  if (!email.success) throw new MemberAdminError('Enter an email address, like name@example.com.')
  const note = noteSchema.safeParse(input.note ?? '')
  if (!note.success) throw new MemberAdminError('Keep the note under 500 characters.')
  return d.transaction(async (tx) => {
    const byEmail = async () => (await tx.select().from(tables.users).where(eq(tables.users.email, email.data)))[0]
    let user = await byEmail()
    let created = false
    if (!user) {
      // Made the way sign up makes an account, minus the password and the terms tick, which only the
      // person can give. Another staff member adding the same email at the same moment: use theirs.
      const username = await freeUsername(tx, email.data)
      const [made] = await tx
        .insert(tables.users)
        .values({ email: email.data, username })
        .onConflictDoNothing()
        .returning()
      user = made ?? (await byEmail())
      if (!user) throw new MemberAdminError('Someone else changed this account just now. Try again.')
      if (made) {
        created = true
        await tx.insert(tables.creatorProfiles).values({ userId: made.id }).onConflictDoNothing()
      }
    }
    if (user.status === 'closed') throw new MemberAdminError(CLOSED_ACCOUNT)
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
      after: {
        status: 'active',
        source: 'staff',
        email: email.data,
        note: note.data || null,
        ...(created ? { accountCreated: true, username: user.username } : {}),
      },
    })
    await notify(
      tx,
      user.id,
      'membership',
      created
        ? accountMadeNotice()
        : {
            title: 'Your membership is active',
            body: 'You can open the modules, start your own campaigns and see the coaching options now.',
            link: '/member',
          },
    )
    return { userId: user.id, email: email.data, created }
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
