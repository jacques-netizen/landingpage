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

  it('refuses an email with no account, and writes nothing', async () => {
    const staff = await user({ role: 'admin' })
    await expect(admin.grantMembership(db, staff.id, { email: 'nobody-here@test.invalid' })).rejects.toThrow(
      admin.NO_ACCOUNT,
    )
    const rows = await db.select().from(tables.auditLog).where(eq(tables.auditLog.actorId, staff.id))
    expect(rows).toHaveLength(0)
  })

  it('refuses a bad email, a long note, a closed account and someone already a member', async () => {
    const staff = await user({ role: 'admin' })
    await expect(admin.grantMembership(db, staff.id, { email: 'not an email' })).rejects.toThrow('Enter an email')
    const u = await user()
    await expect(admin.grantMembership(db, staff.id, { email: u.email, note: 'x'.repeat(501) })).rejects.toThrow(
      'under 500',
    )
    const closed = await user({ status: 'closed' })
    await expect(admin.grantMembership(db, staff.id, { email: closed.email })).rejects.toThrow(admin.NO_ACCOUNT)
    await admin.grantMembership(db, staff.id, { email: u.email })
    await expect(admin.grantMembership(db, staff.id, { email: u.email })).rejects.toThrow('already a member')
    expect(await audits(u.id, 'member.grant')).toHaveLength(1)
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
