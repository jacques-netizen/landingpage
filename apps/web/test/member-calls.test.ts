// Member calls (owner, 2026-12-07: "a calendar in the platform" for the group calls, instead of emailed
// invites). The time zone helper, RSVP rules, the join link only after joining, the .ics file, staff adding,
// changing and cancelling calls with audit rows, and who is let in. Its own test database.
import { createDb, tables } from '@mde/db'
import { and, eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prepareDatabase } from '../../../packages/money/test/global-setup'
import { callIcs, foldLine, icsText } from '@/member/calls/ics'
import {
  callTimeLabel,
  monthGrid,
  safeJoinUrl,
  stepMonth,
  utcToZoned,
  zonedToUtc,
  zoneLabel,
} from '@/member/calls/time'

const URL = process.env.CALLS_TEST_DATABASE_URL ?? 'postgres://postgres@localhost:5432/mde_test_calls'
process.env.DATABASE_URL = URL

const viewer = vi.hoisted(() => ({
  current: null as null | { id: string; email: string; name: string | null; roles: string[] },
}))
vi.mock('@/server/viewer', () => ({
  getViewer: async () => viewer.current,
  hasAccess: (v: { roles: string[] }, access: 'staff' | 'money' | 'admin') =>
    ({ staff: ['reviewer', 'finance', 'admin'], money: ['finance', 'admin'], admin: ['admin'] })[access].some((r) =>
      v.roles.includes(r),
    ),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`)
  },
  forbidden: () => {
    throw new Error('FORBIDDEN')
  },
}))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
const limiter = vi.hoisted(() => ({ allow: true }))
vi.mock('@/server/rate-limit', () => ({
  rateLimit: async () => limiter.allow,
  tooManyRequests: () => new Response('slow down', { status: 429 }),
}))

const { db, sql } = createDb(URL, { max: 2, onnotice: () => {} })

let calls: typeof import('@/server/member-calls')
let memberActions: typeof import('@/app/member/calls/actions')
let adminActions: typeof import('@/app/admin/(nav)/calls/actions')
let icsRoute: typeof import('@/app/member/calls/[id]/ics/route')

beforeAll(async () => {
  await prepareDatabase(URL)
  calls = await import('@/server/member-calls')
  memberActions = await import('@/app/member/calls/actions')
  adminActions = await import('@/app/admin/(nav)/calls/actions')
  icsRoute = await import('@/app/member/calls/[id]/ics/route')
}, 120_000)
afterAll(() => sql.end())
beforeEach(() => {
  viewer.current = null
  limiter.allow = true
})

let n = 0
async function user(opts: { member?: boolean; role?: 'reviewer' | 'finance' | 'admin' } = {}) {
  const [u] = await db
    .insert(tables.users)
    .values({ email: `call${Date.now() % 1e9}-${++n}@test.invalid`, status: 'active', name: `Person ${n}` })
    .returning()
  if (opts.member) await db.insert(tables.memberships).values({ userId: u!.id, status: 'active', source: 'staff' })
  if (opts.role) await db.insert(tables.staffRoles).values({ userId: u!.id, role: opts.role })
  return u!
}
const as = (u: { id: string; email: string }, roles: string[] = []) => {
  viewer.current = { id: u.id, email: u.email, name: null, roles }
}
const HOUR = 3_600_000
async function call(over: Partial<typeof tables.memberCalls.$inferInsert> = {}) {
  const [c] = await db
    .insert(tables.memberCalls)
    .values({ title: 'Group call', startsAt: new Date(Date.now() + 48 * HOUR), ...over })
    .returning()
  return c!
}
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const rsvpOf = async (callId: string, userId: string) =>
  (
    await db
      .select()
      .from(tables.memberCallRsvps)
      .where(and(eq(tables.memberCallRsvps.callId, callId), eq(tables.memberCallRsvps.userId, userId)))
  )[0] ?? null
const audits = (entityId: string, action: string) =>
  db
    .select()
    .from(tables.auditLog)
    .where(and(eq(tables.auditLog.entityId, entityId), eq(tables.auditLog.action, action)))

describe('zonedToUtc', () => {
  it('Brussels in winter is UTC+1: 20:00 on 10 December 2026 is 19:00 UTC', () => {
    expect(zonedToUtc('2026-12-10', '20:00', 'Europe/Brussels')?.toISOString()).toBe('2026-12-10T19:00:00.000Z')
    expect(zonedToUtc('2026-12-24', '20:00', 'Europe/Brussels')?.toISOString()).toBe('2026-12-24T19:00:00.000Z')
  })
  it('Brussels in summer is UTC+2: 20:00 on 9 July 2026 is 18:00 UTC', () => {
    expect(zonedToUtc('2026-07-09', '20:00', 'Europe/Brussels')?.toISOString()).toBe('2026-07-09T18:00:00.000Z')
  })
  it('follows the change days in Brussels (29 March and 25 October 2026)', () => {
    expect(zonedToUtc('2026-03-28', '20:00', 'Europe/Brussels')?.toISOString()).toBe('2026-03-28T19:00:00.000Z')
    expect(zonedToUtc('2026-03-29', '20:00', 'Europe/Brussels')?.toISOString()).toBe('2026-03-29T18:00:00.000Z')
    expect(zonedToUtc('2026-10-25', '20:00', 'Europe/Brussels')?.toISOString()).toBe('2026-10-25T19:00:00.000Z')
    // 02:30 does not happen when the clocks go forward; 02:30 happens twice when they go back (first one).
    expect(zonedToUtc('2026-03-29', '02:30', 'Europe/Brussels')).toBeNull()
    expect(zonedToUtc('2026-10-25', '02:30', 'Europe/Brussels')?.toISOString()).toBe('2026-10-25T00:30:00.000Z')
  })
  it('New York: UTC-5 in winter, UTC-4 in summer, changing on its own dates', () => {
    expect(zonedToUtc('2026-12-10', '14:00', 'America/New_York')?.toISOString()).toBe('2026-12-10T19:00:00.000Z')
    expect(zonedToUtc('2026-07-09', '14:00', 'America/New_York')?.toISOString()).toBe('2026-07-09T18:00:00.000Z')
    // Between the US change (8 March) and the European one (29 March) the gap is five hours, not six.
    expect(zonedToUtc('2026-03-15', '15:00', 'America/New_York')?.toISOString()).toBe('2026-03-15T19:00:00.000Z')
    expect(zonedToUtc('2026-03-08', '02:30', 'America/New_York')).toBeNull()
  })
  it('refuses dates and times that are not real', () => {
    expect(zonedToUtc('2026-02-30', '20:00', 'Europe/Brussels')).toBeNull()
    expect(zonedToUtc('2026-12-10', '24:00', 'Europe/Brussels')).toBeNull()
    expect(zonedToUtc('10/12/2026', '20:00', 'Europe/Brussels')).toBeNull()
    expect(zonedToUtc('2026-12-10', '20:00', 'Not/AZone')).toBeNull()
  })
  it('reads back with utcToZoned, and labels the time for the reader', () => {
    const at = new Date('2026-12-10T19:00:00Z')
    expect(utcToZoned(at, 'Europe/Brussels')).toEqual({ date: '2026-12-10', time: '20:00' })
    expect(utcToZoned(at, 'Australia/Sydney')).toEqual({ date: '2026-12-11', time: '06:00' })
    expect(callTimeLabel(at, 'Europe/Brussels')).toBe('Thu 10 Dec, 20:00 (Brussels time)')
    expect(callTimeLabel(at, 'America/New_York')).toBe('Thu 10 Dec, 14:00 (New York time)')
    expect(zoneLabel('UTC')).toBe('UTC')
  })
  it('builds Monday first month grids and steps months', () => {
    const dec = monthGrid(2026, 12)
    expect(dec[0]).toEqual(
      ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map((d, i) =>
        i === 0 ? null : d,
      ),
    )
    expect(dec.flat().filter(Boolean)).toHaveLength(31)
    expect(dec.every((w) => w.length === 7)).toBe(true)
    expect(stepMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
    expect(stepMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 })
  })
  it('only lets http and https links through', () => {
    expect(safeJoinUrl('https://meet.example.com/abc')).toBe('https://meet.example.com/abc')
    expect(safeJoinUrl('javascript:alert(1)')).toBeNull()
    expect(safeJoinUrl('not a link')).toBeNull()
    expect(safeJoinUrl(null)).toBeNull()
  })
})

describe('RSVP', () => {
  it('saves only the member’s own answer and lets them change it before the start', async () => {
    const a = await user({ member: true })
    const b = await user({ member: true })
    const c = await call()
    as(a)
    expect(await memberActions.rsvpAction({}, form({ id: c.id, status: 'going' }))).toEqual({
      ok: 'You are joining this call.',
    })
    expect((await rsvpOf(c.id, a.id))?.status).toBe('going')
    expect(await rsvpOf(c.id, b.id)).toBeNull()
    // A userId sent with the form is ignored: the answer is always the signed-in member's.
    await memberActions.rsvpAction({}, form({ id: c.id, status: 'not_going', userId: b.id }))
    expect((await rsvpOf(c.id, a.id))?.status).toBe('not_going')
    expect(await rsvpOf(c.id, b.id)).toBeNull()
  })

  it('closes answers once the call has started, and refuses a cancelled call', async () => {
    const a = await user({ member: true })
    const started = await call({ startsAt: new Date(Date.now() - 10 * 60_000) })
    const cancelled = await call({ cancelledAt: new Date() })
    as(a)
    expect((await memberActions.rsvpAction({}, form({ id: started.id, status: 'going' }))).error).toMatch(/started/)
    expect((await memberActions.rsvpAction({}, form({ id: cancelled.id, status: 'going' }))).error).toMatch(/cancelled/)
    expect(await rsvpOf(started.id, a.id)).toBeNull()
    expect(await rsvpOf(cancelled.id, a.id)).toBeNull()
    const c = await call()
    expect(await calls.setRsvp(db, a.id, c.id, 'going', new Date(c.startsAt.getTime() - 1))).toBe('saved')
    expect(await calls.setRsvp(db, a.id, c.id, 'not_going', c.startsAt)).toBe('closed')
  })

  it('refuses bad input, unknown calls and too many tries', async () => {
    const a = await user({ member: true })
    as(a)
    const c = await call()
    expect((await memberActions.rsvpAction({}, form({ id: 'nope', status: 'going' }))).error).toBeTruthy()
    expect((await memberActions.rsvpAction({}, form({ id: c.id, status: 'maybe' }))).error).toBeTruthy()
    expect((await memberActions.rsvpAction({}, form({ id: crypto.randomUUID(), status: 'going' }))).error).toMatch(
      /could not be found/,
    )
    limiter.allow = false
    expect((await memberActions.rsvpAction({}, form({ id: c.id, status: 'going' }))).error).toMatch(/Too many/)
    expect(await rsvpOf(c.id, a.id)).toBeNull()
  })

  it('refuses people who are not members', async () => {
    const c = await call()
    await expect(memberActions.rsvpAction({}, form({ id: c.id, status: 'going' }))).rejects.toThrow('REDIRECT /sign-in')
    const outsider = await user()
    as(outsider)
    await expect(memberActions.rsvpAction({}, form({ id: c.id, status: 'going' }))).rejects.toThrow('REDIRECT /join')
    expect(await rsvpOf(c.id, outsider.id)).toBeNull()
  })
})

describe('what members see', () => {
  it('hides the join link until the member says they are joining, and counts without names', async () => {
    const a = await user({ member: true })
    const b = await user({ member: true })
    const c = await call({ joinUrl: 'https://meet.example.com/group' })
    const before = (await calls.memberCall(db, a.id, c.id))!.call
    expect(before.joinUrl).toBeNull()
    expect(before.going).toBe(0)
    await calls.setRsvp(db, b.id, c.id, 'going')
    await calls.setRsvp(db, a.id, c.id, 'not_going')
    const notGoing = (await calls.memberCall(db, a.id, c.id))!.call
    expect(notGoing.joinUrl).toBeNull()
    expect(notGoing.going).toBe(1)
    expect(JSON.stringify(notGoing)).not.toContain(b.email)
    await calls.setRsvp(db, a.id, c.id, 'going')
    const going = (await calls.memberCall(db, a.id, c.id))!.call
    expect(going.joinUrl).toBe('https://meet.example.com/group')
    expect(going.going).toBe(2)
    expect(going.mine).toBe('going')
  })

  it('never shows a link that is not http(s), even to someone joining', async () => {
    const a = await user({ member: true })
    const c = await call({ joinUrl: 'javascript:alert(1)' })
    await calls.setRsvp(db, a.id, c.id, 'going')
    expect((await calls.memberCall(db, a.id, c.id))!.call.joinUrl).toBeNull()
  })

  it('lists calls not yet over in date order; past calls drop, cancelled ones show for a week', async () => {
    await sql`delete from member_calls`
    const a = await user({ member: true })
    const now = new Date()
    const later = await call({ title: 'Later', startsAt: new Date(now.getTime() + 72 * HOUR) })
    const sooner = await call({ title: 'Sooner', startsAt: new Date(now.getTime() + 24 * HOUR) })
    const live = await call({ title: 'Now', startsAt: new Date(now.getTime() - 30 * 60_000) })
    const past = await call({ title: 'Past', startsAt: new Date(now.getTime() - 48 * HOUR) })
    const justCancelled = await call({
      title: 'Cancelled',
      startsAt: new Date(now.getTime() + 96 * HOUR),
      cancelledAt: new Date(now.getTime() - 2 * 24 * HOUR),
    })
    await call({
      title: 'Cancelled long ago',
      startsAt: new Date(now.getTime() + 30 * 24 * HOUR),
      cancelledAt: new Date(now.getTime() - 8 * 24 * HOUR),
    })
    const { upcoming, calendar } = await calls.memberCalls(db, a.id, now)
    expect(upcoming.map((c) => c.title)).toEqual(['Now', 'Sooner', 'Later', 'Cancelled'])
    expect(upcoming.find((c) => c.id === justCancelled.id)?.cancelled).toBe(true)
    expect(upcoming.find((c) => c.id === live.id)?.open).toBe(false)
    expect(calendar.map((c) => c.id)).toEqual([past.id, live.id, sooner.id, later.id])
    expect((await calls.nextMemberCall(db, a.id, now))?.id).toBe(live.id)
  })
})

describe('Add to my calendar (.ics)', () => {
  it('writes one published event in UTC with a UID, title, description and URL, and no attendees', () => {
    const body = callIcs(
      {
        id: 'abc',
        title: 'Group call; week 1, part 2',
        description: 'Bring one question.\nAnd your numbers.',
        startsAt: new Date('2026-12-10T19:00:00Z'),
        durationMinutes: 60,
        url: 'https://meet.example.com/x',
        updatedAt: new Date('2026-12-07T10:00:00Z'),
      },
      { host: 'app.example.com', now: new Date('2026-12-07T12:00:00Z') },
    )
    const lines = body.split('\r\n')
    expect(lines[0]).toBe('BEGIN:VCALENDAR')
    expect(body.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(lines).toContain('METHOD:PUBLISH')
    expect(lines).toContain('UID:member-call-abc@app.example.com')
    expect(lines).toContain('DTSTART:20261210T190000Z')
    expect(lines).toContain('DTEND:20261210T200000Z')
    expect(lines).toContain('DTSTAMP:20261207T120000Z')
    expect(lines).toContain('SUMMARY:Group call\\; week 1\\, part 2')
    expect(lines).toContain('DESCRIPTION:Bring one question.\\nAnd your numbers.')
    expect(lines).toContain('URL:https://meet.example.com/x')
    expect(body).not.toMatch(/ATTENDEE|ORGANIZER|METHOD:REQUEST/)
  })
  it('escapes text and folds long lines at 75 bytes', () => {
    expect(icsText('a\\b;c,d\r\ne')).toBe('a\\\\b\\;c\\,d\\ne')
    const folded = foldLine(`DESCRIPTION:${'é'.repeat(80)}`)
    for (const part of folded.split('\r\n')) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75)
    expect(folded.split('\r\n ').join('')).toBe(`DESCRIPTION:${'é'.repeat(80)}`)
  })
  it('the download is only for a member joining the call, with the join link in it', async () => {
    const a = await user({ member: true })
    const c = await call({ title: 'Thursday call', joinUrl: 'https://meet.example.com/t' })
    const get = (id: string) => icsRoute.GET(new Request('http://x'), { params: Promise.resolve({ id }) })
    await expect(get(c.id)).rejects.toThrow('REDIRECT /sign-in')
    const outsider = await user()
    as(outsider)
    await expect(get(c.id)).rejects.toThrow('REDIRECT /join')
    as(a)
    expect((await get(c.id)).status).toBe(404)
    expect((await get('not-an-id')).status).toBe(404)
    await calls.setRsvp(db, a.id, c.id, 'going')
    const res = await get(c.id)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/calendar')
    expect(res.headers.get('content-disposition')).toContain('.ics')
    const body = await res.text()
    expect(body).toContain('SUMMARY:Thursday call')
    expect(body).toContain('URL:https://meet.example.com/t')
    expect(body).toContain(`UID:member-call-${c.id}@`)
    expect(body).not.toContain('ATTENDEE')
    await db.update(tables.memberCalls).set({ cancelledAt: new Date() }).where(eq(tables.memberCalls.id, c.id))
    expect((await get(c.id)).status).toBe(404)
  })
})

describe('staff', () => {
  const fields = {
    title: 'Group coaching call',
    description: 'Questions and answers.',
    date: '2027-01-14',
    time: '20:00',
    zone: 'Europe/Brussels',
    duration: '60',
    joinUrl: 'https://meet.example.com/abc',
  }

  it('adds a call from a Brussels time, audited, and nobody is notified', async () => {
    const staff = await user({ role: 'admin' })
    as(staff, ['admin'])
    const notesBefore = await sql`select count(*)::int as n from notifications`
    const r = await adminActions.createCallAction({}, form(fields))
    expect(r.ok).toBeTruthy()
    const [row] = await db.select().from(tables.memberCalls).where(eq(tables.memberCalls.title, 'Group coaching call'))
    expect(row!.startsAt.toISOString()).toBe('2027-01-14T19:00:00.000Z')
    expect(row!.createdBy).toBe(staff.id)
    const [a] = await audits(row!.id, 'member_call.create')
    expect(a!.actorId).toBe(staff.id)
    expect(a!.after).toMatchObject({
      title: 'Group coaching call',
      startsAt: '2027-01-14T19:00:00.000Z',
      enteredZone: 'Europe/Brussels',
    })
    const notesAfter = await sql`select count(*)::int as n from notifications`
    expect(notesAfter[0]!.n).toBe(notesBefore[0]!.n)
  })

  it('checks the form: https join link, length, a real future time', async () => {
    const staff = await user({ role: 'finance' })
    as(staff, ['finance'])
    expect(
      (await adminActions.createCallAction({}, form({ ...fields, joinUrl: 'http://meet.example.com' }))).fields
        ?.joinUrl,
    ).toBeTruthy()
    expect((await adminActions.createCallAction({}, form({ ...fields, duration: '0' }))).fields?.duration).toBeTruthy()
    expect((await adminActions.createCallAction({}, form({ ...fields, title: ' ' }))).fields?.title).toBeTruthy()
    expect((await adminActions.createCallAction({}, form({ ...fields, zone: 'Mars/Base' }))).fields?.zone).toBeTruthy()
    expect((await adminActions.createCallAction({}, form({ ...fields, date: '2020-01-01' }))).fields?.date).toMatch(
      /future/,
    )
    expect(
      (await adminActions.createCallAction({}, form({ ...fields, date: '2027-03-28', time: '02:30' }))).fields?.time,
    ).toMatch(/does not exist/)
    const ok = await adminActions.createCallAction({}, form({ ...fields, title: 'No link call', joinUrl: '' }))
    expect(ok.ok).toBeTruthy()
  })

  it('edits and cancels a call, each audited with before and after', async () => {
    const staff = await user({ role: 'admin' })
    as(staff, ['admin'])
    const c = await call({ title: 'To change' })
    const r = await adminActions.editCallAction(
      {},
      form({ ...fields, id: c.id, title: 'Changed', date: '2027-07-08', time: '20:00', zone: 'Europe/Brussels' }),
    )
    expect(r.ok).toBe('Saved.')
    const [edited] = await db.select().from(tables.memberCalls).where(eq(tables.memberCalls.id, c.id))
    expect(edited!.title).toBe('Changed')
    expect(edited!.startsAt.toISOString()).toBe('2027-07-08T18:00:00.000Z')
    const [e] = await audits(c.id, 'member_call.edit')
    expect(e!.before).toMatchObject({ title: 'To change' })
    expect(e!.after).toMatchObject({ title: 'Changed' })

    expect(await adminActions.cancelCallAction(c.id)).toEqual({ ok: 'Call cancelled.' })
    const [x] = await audits(c.id, 'member_call.cancel')
    expect(x!.actorId).toBe(staff.id)
    expect((x!.after as { cancelledAt: string | null }).cancelledAt).toBeTruthy()
    expect((await adminActions.cancelCallAction(c.id)).error).toMatch(/already cancelled/)
    expect((await adminActions.editCallAction({}, form({ ...fields, id: c.id }))).error).toMatch(/cancelled/)
    expect((await adminActions.cancelCallAction('nope')).error).toBeTruthy()
  })

  it('lists who is joining and who cannot for staff', async () => {
    const c = await call()
    const a = await user({ member: true })
    const b = await user({ member: true })
    await calls.setRsvp(db, a.id, c.id, 'going')
    await calls.setRsvp(db, b.id, c.id, 'not_going')
    const s = (await calls.callForStaff(db, c.id))!
    expect(s.going.map((p) => p.email)).toEqual([a.email])
    expect(s.notGoing.map((p) => p.email)).toEqual([b.email])
    const { upcoming } = await calls.listCallsForStaff(db)
    expect(upcoming.find((x) => x.id === c.id)).toMatchObject({ going: 1, notGoing: 1 })
  })

  it('refuses non-staff and reviewers', async () => {
    const c = await call()
    await expect(adminActions.createCallAction({}, form(fields))).rejects.toThrow('REDIRECT /staff/sign-in')
    const m = await user({ member: true })
    as(m)
    await expect(adminActions.createCallAction({}, form(fields))).rejects.toThrow('FORBIDDEN')
    await expect(adminActions.cancelCallAction(c.id)).rejects.toThrow('FORBIDDEN')
    const reviewer = await user({ role: 'reviewer' })
    as(reviewer, ['reviewer'])
    await expect(adminActions.editCallAction({}, form({ ...fields, id: c.id }))).rejects.toThrow('FORBIDDEN')
    expect(await audits(c.id, 'member_call.cancel')).toHaveLength(0)
  })
})
