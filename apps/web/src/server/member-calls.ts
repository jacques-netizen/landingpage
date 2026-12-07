import 'server-only'
import { tables, writeAudit, type Db } from '@mde/db'
import { and, asc, desc, eq, gt, inArray, isNull, lt, sql } from 'drizzle-orm'
import { z } from 'zod'
import { isCallZone, safeJoinUrl, zonedToUtc } from '@/member/calls/time'

// Member group calls (owner, 2026-12-07: "a calendar in the platform" where members see the calls and say
// they are joining, instead of emailed invites). Staff add, edit and cancel calls (audited); members answer
// for themselves only, until the call starts. Nothing here sends an email or a notification.

const c = tables.memberCalls
const r = tables.memberCallRsvps

export type RsvpStatus = 'going' | 'not_going'
export const CANCELLED_SHOWN_DAYS = 7
const DAY = 86_400_000

export class CallInputError extends Error {}

/** When a call ends. */
export const callEnd = (call: { startsAt: Date; durationMinutes: number }) =>
  new Date(call.startsAt.getTime() + call.durationMinutes * 60_000)

// ---------- Members ----------

export type MemberCall = {
  id: string
  title: string
  description: string
  startsAt: Date
  durationMinutes: number
  cancelled: boolean
  going: number
  mine: RsvpStatus | null
  /** Only when this member is going, the call is not cancelled and the link is http(s). */
  joinUrl: string | null
  /** Answers are closed once the call has started. */
  open: boolean
}

function toMemberCall(row: typeof c.$inferSelect, going: number, mine: RsvpStatus | null, now: Date): MemberCall {
  const cancelled = !!row.cancelledAt
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    startsAt: row.startsAt,
    durationMinutes: row.durationMinutes,
    cancelled,
    going,
    mine,
    joinUrl: !cancelled && mine === 'going' ? safeJoinUrl(row.joinUrl) : null,
    open: !cancelled && now < row.startsAt,
  }
}

async function withRsvps(d: Db, rows: (typeof c.$inferSelect)[], userId: string, now: Date) {
  if (!rows.length) return []
  const ids = rows.map((x) => x.id)
  const [counts, mine] = await Promise.all([
    d
      .select({ callId: r.callId, n: sql<number>`count(*)::int` })
      .from(r)
      .where(and(inArray(r.callId, ids), eq(r.status, 'going')))
      .groupBy(r.callId),
    d
      .select({ callId: r.callId, status: r.status })
      .from(r)
      .where(and(inArray(r.callId, ids), eq(r.userId, userId))),
  ])
  const count = new Map(counts.map((x) => [x.callId, x.n]))
  const own = new Map(mine.map((x) => [x.callId, x.status as RsvpStatus]))
  return rows.map((x) => toMemberCall(x, count.get(x.id) ?? 0, own.get(x.id) ?? null, now))
}

/**
 * What a member sees on Calls. `upcoming`: calls not yet over, in date order; a cancelled call stays (shown
 * as cancelled) for a week after it was cancelled, while its time is still ahead. `calendar`: every call
 * not cancelled from about three months back to a year ahead, for the month grid.
 */
export async function memberCalls(d: Db, userId: string, now = new Date()) {
  const from = new Date(now.getTime() - 100 * DAY)
  const to = new Date(now.getTime() + 400 * DAY)
  const rows = await d
    .select()
    .from(c)
    .where(and(gt(c.startsAt, from), lt(c.startsAt, to)))
    .orderBy(asc(c.startsAt))
    .limit(500)
  const all = await withRsvps(d, rows, userId, now)
  const cancelShownFrom = new Date(now.getTime() - CANCELLED_SHOWN_DAYS * DAY)
  const byId = new Map(rows.map((x) => [x.id, x]))
  const upcoming = all.filter((x) => {
    const row = byId.get(x.id)!
    if (row.cancelledAt) return row.cancelledAt > cancelShownFrom && row.startsAt > now
    return callEnd(row) > now
  })
  return { upcoming, calendar: all.filter((x) => !x.cancelled) }
}

/** The next call for the member home: the first one not yet over and not cancelled. */
export async function nextMemberCall(d: Db, userId: string, now = new Date()): Promise<MemberCall | null> {
  const rows = await d
    .select()
    .from(c)
    .where(
      and(
        isNull(c.cancelledAt),
        sql`${c.startsAt} + make_interval(mins => ${c.durationMinutes}) > ${now.toISOString()}::timestamptz`,
      ),
    )
    .orderBy(asc(c.startsAt))
    .limit(1)
  return (await withRsvps(d, rows, userId, now))[0] ?? null
}

/** One call for one member, as Calls shows it, or null when there is no such call. */
export async function memberCall(d: Db, userId: string, callId: string, now = new Date()) {
  const [row] = await d.select().from(c).where(eq(c.id, callId))
  if (!row) return null
  return { row, call: (await withRsvps(d, [row], userId, now))[0]! }
}

export type RsvpResult = 'saved' | 'not_found' | 'cancelled' | 'closed'

/** A member says they are joining or not. Only their own answer; refused once the call starts or if cancelled. */
export async function setRsvp(
  d: Db,
  userId: string,
  callId: string,
  status: RsvpStatus,
  now = new Date(),
): Promise<RsvpResult> {
  return d.transaction(async (tx) => {
    const [row] = await tx.select().from(c).where(eq(c.id, callId)).for('share')
    if (!row) return 'not_found'
    if (row.cancelledAt) return 'cancelled'
    if (now >= row.startsAt) return 'closed'
    await tx
      .insert(r)
      .values({ callId, userId, status, updatedAt: now })
      .onConflictDoUpdate({ target: [r.callId, r.userId], set: { status, updatedAt: now } })
    return 'saved'
  })
}

// ---------- Staff ----------

const text = (max: number, msg: string) => z.string().trim().max(max, msg)

export const callFormSchema = z
  .object({
    title: text(120, 'Keep the title under 120 characters.').min(1, 'Give the call a title.'),
    description: text(2000, 'Keep the description under 2,000 characters.'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date.'),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Pick a time, like 20:00.'),
    zone: z.string().refine(isCallZone, 'Pick a time zone from the list.'),
    duration: z.coerce
      .number({ error: 'Enter the length in minutes.' })
      .int('Enter the length in whole minutes.')
      .min(5, 'A call is at least 5 minutes.')
      .max(600, 'A call is at most 600 minutes.'),
    joinUrl: z
      .string()
      .trim()
      .max(500, 'Keep the link under 500 characters.')
      .refine(
        (v) => v === '' || (safeJoinUrl(v)?.startsWith('https://') ?? false),
        'The join link must start with https://',
      ),
  })
  .transform((v, ctx) => {
    const startsAt = zonedToUtc(v.date, v.time, v.zone)
    if (!startsAt) {
      ctx.addIssue({ code: 'custom', path: ['time'], message: 'That date and time does not exist in this time zone.' })
      return z.NEVER
    }
    return {
      title: v.title,
      description: v.description,
      startsAt,
      durationMinutes: v.duration,
      joinUrl: v.joinUrl ? safeJoinUrl(v.joinUrl) : null,
      zone: v.zone,
    }
  })

export type CallInput = z.input<typeof callFormSchema>
export type CallFieldErrors = Partial<
  Record<'title' | 'description' | 'date' | 'time' | 'zone' | 'duration' | 'joinUrl', string>
>

export function parseCallForm(input: CallInput) {
  const p = callFormSchema.safeParse(input)
  if (p.success) return { ok: true as const, data: p.data }
  const fields: CallFieldErrors = {}
  for (const i of p.error.issues) {
    const k = String(i.path[0] ?? 'title') as keyof CallFieldErrors
    fields[k] ??= i.message
  }
  return { ok: false as const, fields }
}

const auditView = (row: typeof c.$inferSelect) => ({
  title: row.title,
  description: row.description,
  startsAt: row.startsAt.toISOString(),
  durationMinutes: row.durationMinutes,
  joinUrl: row.joinUrl,
  cancelledAt: row.cancelledAt?.toISOString() ?? null,
})

type Parsed = Extract<ReturnType<typeof parseCallForm>, { ok: true }>['data']

/** Staff add a call. It must start in the future. Audited. */
export async function createCall(d: Db, staffId: string, input: Parsed, now = new Date()) {
  if (input.startsAt <= now) throw new CallInputError('The call must start in the future.')
  return d.transaction(async (tx) => {
    const [row] = await tx
      .insert(c)
      .values({
        title: input.title,
        description: input.description,
        startsAt: input.startsAt,
        durationMinutes: input.durationMinutes,
        joinUrl: input.joinUrl,
        createdBy: staffId,
      })
      .returning()
    await writeAudit(tx, {
      actorId: staffId,
      action: 'member_call.create',
      entity: 'member_call',
      entityId: row!.id,
      after: { ...auditView(row!), enteredZone: input.zone },
    })
    return row!
  })
}

/** Staff change a call that is not cancelled. Answers already given stay. Audited. */
export async function editCall(d: Db, staffId: string, callId: string, input: Parsed) {
  return d.transaction(async (tx) => {
    const [before] = await tx.select().from(c).where(eq(c.id, callId)).for('update')
    if (!before) throw new CallInputError('That call could not be found.')
    if (before.cancelledAt) throw new CallInputError('This call was cancelled, so it cannot be changed.')
    const [row] = await tx
      .update(c)
      .set({
        title: input.title,
        description: input.description,
        startsAt: input.startsAt,
        durationMinutes: input.durationMinutes,
        joinUrl: input.joinUrl,
        updatedAt: new Date(),
      })
      .where(eq(c.id, callId))
      .returning()
    await writeAudit(tx, {
      actorId: staffId,
      action: 'member_call.edit',
      entity: 'member_call',
      entityId: callId,
      before: auditView(before),
      after: { ...auditView(row!), enteredZone: input.zone },
    })
    return row!
  })
}

/** Staff cancel a call (soft: members see it as cancelled for a week). Audited. */
export async function cancelCall(d: Db, staffId: string, callId: string, now = new Date()) {
  return d.transaction(async (tx) => {
    const [before] = await tx.select().from(c).where(eq(c.id, callId)).for('update')
    if (!before) throw new CallInputError('That call could not be found.')
    if (before.cancelledAt) throw new CallInputError('This call is already cancelled.')
    const [row] = await tx.update(c).set({ cancelledAt: now, updatedAt: now }).where(eq(c.id, callId)).returning()
    await writeAudit(tx, {
      actorId: staffId,
      action: 'member_call.cancel',
      entity: 'member_call',
      entityId: callId,
      before: auditView(before),
      after: auditView(row!),
    })
    return row!
  })
}

/** Every call for staff: upcoming first (soonest first), then past (latest first), with answer counts. */
export async function listCallsForStaff(d: Db, now = new Date()) {
  const counts = d
    .select({
      callId: r.callId,
      going: sql<number>`count(*) filter (where ${r.status} = 'going')::int`.as('going'),
      notGoing: sql<number>`count(*) filter (where ${r.status} = 'not_going')::int`.as('not_going'),
    })
    .from(r)
    .groupBy(r.callId)
    .as('counts')
  const rows = await d
    .select({
      call: c,
      going: sql<number>`coalesce(${counts.going}, 0)`,
      notGoing: sql<number>`coalesce(${counts.notGoing}, 0)`,
    })
    .from(c)
    .leftJoin(counts, eq(counts.callId, c.id))
    .orderBy(desc(c.startsAt))
    .limit(500)
  const list = rows.map((x) => ({ ...x.call, going: Number(x.going), notGoing: Number(x.notGoing) }))
  const upcoming = list.filter((x) => callEnd(x) > now).reverse()
  const past = list.filter((x) => callEnd(x) <= now)
  return { upcoming, past }
}

/** One call for staff, with who is joining and who cannot (name and email). */
export async function callForStaff(d: Db, callId: string) {
  const [row] = await d.select().from(c).where(eq(c.id, callId))
  if (!row) return null
  const u = tables.users
  const people = await d
    .select({ userId: r.userId, status: r.status, updatedAt: r.updatedAt, email: u.email, name: u.name })
    .from(r)
    .innerJoin(u, eq(u.id, r.userId))
    .where(eq(r.callId, callId))
    .orderBy(asc(u.email))
  return {
    call: row,
    going: people.filter((p) => p.status === 'going'),
    notGoing: people.filter((p) => p.status === 'not_going'),
  }
}
