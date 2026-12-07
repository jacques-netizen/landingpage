// Times for member group calls (owner, 2026-12-07: calls at 8 pm Brussels time, shown in the platform).
// Calls are stored in UTC. Staff enter a local date and time in a zone; members see the time in their
// own zone. Pure functions on Intl only, so they run on the server and in the browser alike.

/** The zones staff can pick when adding a call. Brussels first: the owner's calls are at 8 pm Brussels time. */
export const CALL_ZONES = [
  ['Europe/Brussels', 'Brussels'],
  ['Europe/London', 'London'],
  ['Africa/Accra', 'Accra'],
  ['Africa/Lagos', 'Lagos'],
  ['Asia/Dubai', 'Dubai'],
  ['America/New_York', 'New York'],
  ['America/Chicago', 'Chicago'],
  ['America/Los_Angeles', 'Los Angeles'],
  ['Australia/Sydney', 'Sydney'],
  ['UTC', 'UTC'],
] as const

export type CallZone = (typeof CALL_ZONES)[number][0]
export const DEFAULT_CALL_ZONE: CallZone = 'Europe/Brussels'
export const isCallZone = (z: unknown): z is CallZone => CALL_ZONES.some(([v]) => v === z)

const partsCache = new Map<string, Intl.DateTimeFormat>()
function partsFormat(zone: string) {
  let f = partsCache.get(zone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    partsCache.set(zone, f)
  }
  return f
}

/** The wall clock in a zone at an instant, as numbers. */
export function wallClock(at: Date, zone: string) {
  const p: Record<string, number> = {}
  for (const x of partsFormat(zone).formatToParts(at)) if (x.type !== 'literal') p[x.type] = Number(x.value)
  return { year: p.year!, month: p.month!, day: p.day!, hour: p.hour! % 24, minute: p.minute!, second: p.second! }
}

/** How far a zone is ahead of UTC at an instant, in milliseconds (Brussels in winter: one hour). */
export function zoneOffsetMs(at: Date, zone: string): number {
  const w = wallClock(at, zone)
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second)
  return asUtc - Math.floor(at.getTime() / 1000) * 1000
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/

/**
 * A local date ("2026-12-10") and time ("20:00") in a zone, as the UTC instant. Correct across daylight
 * saving changes: the offset is looked up at the instant itself. Returns null for a date or time that is
 * not real, and for a time the clocks skip in that zone (02:30 on the night clocks go forward). A time
 * that happens twice (the night clocks go back) gives the first one.
 */
export function zonedToUtc(date: string, time: string, zone: string): Date | null {
  const d = DATE.exec(date)
  const t = TIME.exec(time)
  if (!d || !t) return null
  const [y, mo, da, h, mi] = [Number(d[1]), Number(d[2]), Number(d[3]), Number(t[1]), Number(t[2])]
  const wall = Date.UTC(y, mo - 1, da, h, mi)
  const check = new Date(wall)
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== da) return null
  try {
    // Two candidates, from the offsets a few hours either side; keep the earliest that reads back right.
    const offsets = [...new Set([-12, 12].map((hrs) => zoneOffsetMs(new Date(wall + hrs * 3_600_000), zone)))]
    const hits = offsets
      .map((o) => wall - o)
      .filter((ms) => {
        const w = wallClock(new Date(ms), zone)
        return w.year === y && w.month === mo && w.day === da && w.hour === h && w.minute === mi
      })
      .sort((a, b) => a - b)
    return hits.length ? new Date(hits[0]!) : null
  } catch {
    return null
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** The date and time fields for a staff form: the instant's wall clock in a zone. */
export function utcToZoned(at: Date, zone: string): { date: string; time: string } {
  const w = wallClock(at, zone)
  return { date: `${w.year}-${pad(w.month)}-${pad(w.day)}`, time: `${pad(w.hour)}:${pad(w.minute)}` }
}

/** "Brussels time", "New York time", "UTC": a zone's place name for the reader. */
export function zoneLabel(zone: string): string {
  if (zone === 'UTC' || zone === 'Etc/UTC') return 'UTC'
  const city = zone.split('/').pop()?.replace(/_/g, ' ')
  return city ? `${city} time` : zone
}

/** "Thu 10 Dec, 20:00 (Brussels time)". */
export function callTimeLabel(at: Date, zone: string): string {
  const day = at.toLocaleDateString('en-GB', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short' })
  const { time } = utcToZoned(at, zone)
  return `${day}, ${time} (${zoneLabel(zone)})`
}

/** "Thursday 10 December": a long day name for headings. */
export function longDayLabel(at: Date, zone: string): string {
  return at.toLocaleDateString('en-GB', { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' })
}

/** "1 hour", "90 minutes", "2 hours". */
export function lengthLabel(minutes: number): string {
  if (minutes % 60 === 0) return minutes === 60 ? '1 hour' : `${minutes / 60} hours`
  return `${minutes} minutes`
}

/** "YYYY-MM-DD" of an instant in a zone: the calendar day a call falls on for that reader. */
export function dayKey(at: Date, zone: string): string {
  return utcToZoned(at, zone).date
}

/**
 * The weeks of a month for a calendar grid, Monday first. Each week has seven day keys
 * ("2026-12-01"), with null for days outside the month.
 */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = new Date(Date.UTC(year, month - 1, 1))
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const lead = (first.getUTCDay() + 6) % 7
  const cells: (string | null)[] = Array.from({ length: lead }, () => null)
  for (let d = 1; d <= days; d++) cells.push(`${year}-${pad(month)}-${pad(d)}`)
  while (cells.length % 7) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

/** The month after or before, as { year, month } with month 1 to 12. */
export function stepMonth(year: number, month: number, by: number) {
  const m = year * 12 + (month - 1) + by
  return { year: Math.floor(m / 12), month: (m % 12) + 1 }
}

/** "December 2026". */
export function monthLabel(year: number, month: number): string {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  })
}

/** Only an http or https address may be a join link. */
export function safeJoinUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}
