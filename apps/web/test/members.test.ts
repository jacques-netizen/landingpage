// Members (owner, 2026-12-06): who counts as a member, the member guard's redirects, staff adding and
// removing members (audited, and the member is told), and the member home's pure helpers.
import { createDb, tables } from '@mde/db'
import { and, eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prepareDatabase } from '../../../packages/money/test/global-setup'

// Its own database, so these tests never empty one that another suite is using.
const URL = process.env.MEMBERS_TEST_DATABASE_URL ?? 'postgres://postgres@localhost:5432/mde_test_members'
process.env.DATABASE_URL = URL

const viewer = vi.hoisted(() => ({
  current: null as null | { id: string; email: string; name: string | null; roles: string[] },
}))
vi.mock('@/server/viewer', () => ({ getViewer: async () => viewer.current }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`)
  },
}))

const { db, sql } = createDb(URL, { max: 2, onnotice: () => {} })

let member: typeof import('@/server/member')
let admin: typeof import('@/server/members-admin')
let progress: typeof import('@/member/progress')

beforeAll(async () => {
  await prepareDatabase(URL)
  member = await import('@/server/member')
  admin = await import('@/server/members-admin')
  progress = await import('@/member/progress')
}, 120_000)
afterAll(() => sql.end())

let n = 0
async function user(opts: { role?: 'reviewer' | 'finance' | 'admin'; status?: string } = {}) {
  const [u] = await db
    .insert(tables.users)
    .values({ email: `m${Date.now() % 1e9}-${++n}@test.invalid`, status: opts.status ?? 'active' })
    .returning()
  if (opts.role) await db.insert(tables.staffRoles).values({ userId: u!.id, role: opts.role })
  return u!
}
const audits = (entityId: string, action: string) =>
  db
    .select()
    .from(tables.auditLog)
    .where(and(eq(tables.auditLog.entityId, entityId), eq(tables.auditLog.action, action)))
const notes = (userId: string) => db.select().from(tables.notifications).where(eq(tables.notifications.userId, userId))
const membershipOf = async (userId: string) =>
  (await db.select().from(tables.memberships).where(eq(tables.memberships.userId, userId)))[0] ?? null

describe('membershipIsActive', () => {
  const row = (status: string) => ({ status }) as Parameters<typeof member.membershipIsActive>[0]
  it('counts active and past due (Whop retrying the card), not cancelled or none', () => {
    expect(member.membershipIsActive(row('active'))).toBe(true)
    expect(member.membershipIsActive(row('past_due'))).toBe(true)
    expect(member.membershipIsActive(row('cancelled'))).toBe(false)
    expect(member.membershipIsActive(null)).toBe(false)
  })
})

describe('requireMember', () => {
  beforeEach(() => {
    viewer.current = null
  })
  it('sends a signed out visitor to sign in and back to the page', async () => {
    await expect(member.requireMember('/member/coaching')).rejects.toThrow(
      'REDIRECT /sign-in?next=%2Fmember%2Fcoaching',
    )
  })
  it('sends a signed in person without a membership to /join, carrying the page', async () => {
    const u = await user()
    viewer.current = { id: u.id, email: u.email, name: null, roles: [] }
    await expect(member.requireMember()).rejects.toThrow('REDIRECT /join')
    await expect(member.requireMember('/member/modules')).rejects.toThrow('REDIRECT /join?next=%2Fmember%2Fmodules')
  })
  it('sends someone whose membership ended to /join', async () => {
    const u = await user()
    await db.insert(tables.memberships).values({ userId: u.id, source: 'staff', status: 'cancelled' })
    viewer.current = { id: u.id, email: u.email, name: null, roles: [] }
    await expect(member.requireMember()).rejects.toThrow('REDIRECT /join')
  })
  it('lets an active or past due member in', async () => {
    for (const status of ['active', 'past_due']) {
      const u = await user()
      await db.insert(tables.memberships).values({ userId: u.id, source: 'whop', status })
      viewer.current = { id: u.id, email: u.email, name: null, roles: [] }
      const m = await member.requireMember()
      expect(m.viewer.id).toBe(u.id)
      expect(m.membership?.status).toBe(status)
      expect(m.isStaff).toBe(false)
    }
  })
  it('lets staff in without a membership, to check the area', async () => {
    const u = await user({ role: 'reviewer' })
    viewer.current = { id: u.id, email: u.email, name: null, roles: ['reviewer'] }
    const m = await member.requireMember()
    expect(m.isStaff).toBe(true)
    expect(m.membership).toBeNull()
  })
})

describe('staff adding and removing members', () => {
  it('adds an existing account, audits it and tells the member', async () => {
    const staff = await user({ role: 'finance' })
    const u = await user()
    const r = await admin.grantMembership(db, staff.id, {
      email: `  ${u.email.toUpperCase()} `,
      note: 'Paid by bank transfer',
    })
    expect(r.userId).toBe(u.id)
    const m = await membershipOf(u.id)
    expect(m).toMatchObject({ status: 'active', source: 'staff', grantedBy: staff.id, note: 'Paid by bank transfer' })
    expect(m!.currentPeriodEnd).toBeNull()
    const [a] = await audits(u.id, 'member.grant')
    expect(a).toMatchObject({ actorId: staff.id, entity: 'user' })
    expect(a!.after).toMatchObject({ status: 'active', source: 'staff' })
    const [note] = await notes(u.id)
    expect(note).toMatchObject({ kind: 'membership', title: 'Your membership is active', link: '/member' })
    expect(note!.emailStatus).toBe('pending')
  })

  it('makes the account when no account uses the email: no password, no terms, audited, told once', async () => {
    const staff = await user({ role: 'admin' })
    const local = `new.p${Date.now() % 1e9}`
    const email = `${local}+tag@test.invalid`
    const r = await admin.grantMembership(db, staff.id, { email: `  ${email.toUpperCase()} `, note: 'Paid in cash' })
    expect(r.created).toBe(true)
    expect(r.email).toBe(email)
    const [u] = await db.select().from(tables.users).where(eq(tables.users.id, r.userId))
    expect(u).toMatchObject({ email, status: 'active', passwordHash: null, termsAcceptedAt: null, emailVerified: null })
    expect(u!.username).toBe(local)
    const [profile] = await db.select().from(tables.creatorProfiles).where(eq(tables.creatorProfiles.userId, u!.id))
    expect(profile).toBeTruthy()
    expect(await membershipOf(u!.id)).toMatchObject({
      status: 'active',
      source: 'staff',
      grantedBy: staff.id,
      note: 'Paid in cash',
    })
    const [a] = await audits(u!.id, 'member.grant')
    expect(a).toMatchObject({ actorId: staff.id, entity: 'user', before: null })
    expect(a!.after).toMatchObject({ status: 'active', source: 'staff', email, accountCreated: true, username: local })
    const told = await notes(u!.id)
    expect(told).toHaveLength(1)
    expect(told[0]).toMatchObject({
      kind: 'membership',
      title: 'An account has been made for you',
      link: '/sign-in?next=/member',
      emailStatus: 'pending',
    })
    expect(told[0]!.body).toContain('Email me a sign-in link')
    expect(told[0]!.body).toContain('/profile')
    expect(told[0]!.body).not.toMatch(/[\u2013\u2014]|password:|token/i)
    // The email the worker sends from that row: the sign-in page link, no password, no token.
    const { notificationEmail } = await import('@mde/notifications')
    const { env } = await import('@mde/config')
    const mail = notificationEmail(told[0]!, email, u!.id)
    expect(mail.to).toBe(email)
    expect(mail.text).toContain(`${env().APP_URL.replace(/\/$/, '')}/sign-in?next=/member`)
    expect(mail.text + mail.html).not.toMatch(/[\u2013\u2014]|token=|callback/i)
    // The existing account path is unchanged: no new account, the usual message.
    const again = await user()
    const r2 = await admin.grantMembership(db, staff.id, { email: again.email })
    expect(r2).toMatchObject({ userId: again.id, created: false })
    expect((await audits(again.id, 'member.grant'))[0]!.after).not.toHaveProperty('accountCreated')
  })

  it('gives a made account a free username, with a number when the name is taken', async () => {
    const staff = await user({ role: 'admin' })
    const tag = `taken${Date.now() % 1e6}`
    await db.insert(tables.users).values({ email: `${tag}-a@other.invalid`, username: tag })
    const r = await admin.grantMembership(db, staff.id, { email: `${tag}@test.invalid` })
    const [u] = await db.select().from(tables.users).where(eq(tables.users.id, r.userId))
    expect(u!.username).toBe(`${tag}2`)
    const r3 = await admin.grantMembership(db, staff.id, { email: `${tag}@third.invalid` })
    const [u3] = await db.select().from(tables.users).where(eq(tables.users.id, r3.userId))
    expect(u3!.username).toBe(`${tag}3`)
    // A local part that breaks the rule still gives a valid name.
    expect(await admin.freeUsername(db, 'x@test.invalid')).toMatch(/^member\d*$/)
    expect(await admin.freeUsername(db, '__Ab-C!d@test.invalid')).toMatch(/^abcd/)
    const long = await admin.freeUsername(db, `${'a'.repeat(30)}@test.invalid`)
    expect(long.length).toBeLessThanOrEqual(20)
  })

  it('removes a member: cancelled, audited, told; and can add them back', async () => {
    const staff = await user({ role: 'admin' })
    const u = await user()
    await admin.grantMembership(db, staff.id, { email: u.email })
    await admin.removeMembership(db, staff.id, u.id)
    expect((await membershipOf(u.id))!.status).toBe('cancelled')
    const [a] = await audits(u.id, 'member.remove')
    expect(a).toMatchObject({
      actorId: staff.id,
      before: { status: 'active', source: 'staff' },
      after: { status: 'cancelled' },
    })
    const titles = (await notes(u.id)).map((x) => x.title)
    expect(titles).toContain('Your membership has ended')
    await expect(admin.removeMembership(db, staff.id, u.id)).rejects.toThrow('already ended')

    await admin.grantMembership(db, staff.id, { email: u.email, note: 'Back again' })
    expect(await membershipOf(u.id)).toMatchObject({ status: 'active', source: 'staff', note: 'Back again' })
    expect(await audits(u.id, 'member.grant')).toHaveLength(2)
  })

  it('switching a Whop membership that ended back on makes it a staff grant with no end date', async () => {
    const staff = await user({ role: 'admin' })
    const u = await user()
    await db.insert(tables.memberships).values({
      userId: u.id,
      source: 'whop',
      status: 'cancelled',
      whopMembershipId: `mem_${u.id.slice(0, 8)}`,
      currentPeriodEnd: new Date('2026-12-01T00:00:00Z'),
    })
    await admin.grantMembership(db, staff.id, { email: u.email })
    const m = await membershipOf(u.id)
    expect(m).toMatchObject({ status: 'active', source: 'staff', currentPeriodEnd: null })
    const [a] = await audits(u.id, 'member.grant')
    expect(a!.before).toMatchObject({ status: 'cancelled', source: 'whop' })
  })

  it('refuses to remove someone who is not a member', async () => {
    const staff = await user({ role: 'admin' })
    const u = await user()
    await expect(admin.removeMembership(db, staff.id, u.id)).rejects.toThrow('not a member')
  })

  it('lists and searches members', async () => {
    const staff = await user({ role: 'admin' })
    const u = await user()
    await admin.grantMembership(db, staff.id, { email: u.email })
    const all = await admin.listMembers(db)
    expect(all.some((r) => r.userId === u.id)).toBe(true)
    const found = await admin.listMembers(db, u.email.slice(0, 12))
    expect(found.map((r) => r.userId)).toContain(u.id)
    expect(await admin.listMembers(db, 'zz_no_such_member_%')).toHaveLength(0)
  })
})

describe('member home helpers', () => {
  const mods = [
    {
      slug: 'a',
      title: 'A',
      summary: '',
      lessons: [
        { slug: 'one', title: 'One', summary: '' },
        { slug: 'two', title: 'Two', summary: '' },
      ],
    },
    { slug: 'b', title: 'B', summary: '', lessons: [{ slug: 'three', title: 'Three', summary: '' }] },
  ]
  it('finds the first unfinished lesson and counts progress', () => {
    const p = progress.progressSummary(mods, new Set(['a/one']))
    expect(p).toMatchObject({ totalLessons: 3, doneLessons: 1, modulesDone: 0, totalModules: 2, fresh: false })
    expect(p.next).toMatchObject({ moduleSlug: 'a', lessonSlug: 'two', href: '/member/modules/a/two' })
    const later = progress.progressSummary(mods, new Set(['a/one', 'a/two']))
    expect(later.modulesDone).toBe(1)
    expect(later.next?.href).toBe('/member/modules/b/three')
  })
  it('says fresh with nothing done, and no next lesson when all are done', () => {
    expect(progress.progressSummary(mods, new Set()).fresh).toBe(true)
    const all = progress.progressSummary(mods, new Set(['a/one', 'a/two', 'b/three']))
    expect(all.next).toBeNull()
    expect(all.modulesDone).toBe(2)
    expect(progress.progressSummary([], new Set()).next).toBeNull()
  })
  it('keeps /join?next= inside the member area', () => {
    expect(progress.memberNext('/member/modules/a/two')).toBe('/member/modules/a/two')
    expect(progress.memberNext('/member')).toBe('/member')
    for (const bad of [undefined, '', '/admin', 'https://evil.test', '//evil.test', '/memberx', '/member//evil.test'])
      expect(progress.memberNext(bad)).toBe('/member')
  })
  it('shows prices in whole cents without floats', () => {
    expect(progress.priceLabel(5000)).toBe('$50')
    expect(progress.priceLabel(500000)).toBe('$5,000')
    expect(progress.priceLabel(5050)).toBe('$50.50')
    expect(progress.priceLabel(5005)).toBe('$50.05')
    expect(() => progress.priceLabel(50.5)).toThrow()
  })
  it('reads the company share as basis points and back', () => {
    expect(progress.percentToBps('20')).toBe(2000)
    expect(progress.percentToBps('12.5%')).toBe(1250)
    expect(progress.percentToBps('12.05')).toBe(1205)
    expect(progress.percentToBps('0')).toBe(0)
    expect(progress.percentToBps('100')).toBe(10000)
    for (const bad of ['', '101', '-5', '12.345', 'twenty', '1e2']) expect(progress.percentToBps(bad)).toBeNull()
    expect(progress.bpsToPercent(2000)).toBe('20')
    expect(progress.bpsToPercent(1250)).toBe('12.5')
    expect(progress.bpsToPercent(1205)).toBe('12.05')
    expect(progress.bpsToPercent(0)).toBe('0')
  })
  it('names every request status in plain words', () => {
    for (const s of [
      'draft',
      'awaiting_payment',
      'paid',
      'approved',
      'rejected',
      'live',
      'refunded',
      'submitted',
      'contacted',
    ])
      expect(progress.requestStatus(s).label).not.toBe(s)
  })
})
