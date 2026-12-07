// One member call as a calendar file (.ics), for "Add to my calendar". A plain published event: no
// organizer and no attendee lines, so a calendar app never sends an invite to anyone (owner, 2026-12-07:
// no emailed invites).

export type IcsCall = {
  id: string
  title: string
  description: string
  startsAt: Date
  durationMinutes: number
  url: string | null
  /** Bumped when the call changes, so a calendar that imported it before takes the new version. */
  updatedAt: Date
}

const stamp = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')

/** RFC 5545 text: backslash, semicolon, comma and new lines escaped. */
export function icsText(s: string): string {
  return s
    .replace(/\r\n?/g, '\n')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n')
}

/** Lines longer than 75 bytes are folded: CRLF and a space, never splitting a character. */
export function foldLine(line: string): string {
  const enc = new TextEncoder()
  const out: string[] = []
  let cur = ''
  let bytes = 0
  for (const ch of line) {
    const n = enc.encode(ch).length
    const max = out.length ? 74 : 75
    if (bytes + n > max) {
      out.push(cur)
      cur = ''
      bytes = 0
    }
    cur += ch
    bytes += n
  }
  out.push(cur)
  return out.join('\r\n ')
}

export function callIcs(call: IcsCall, opts: { host: string; now?: Date }): string {
  const end = new Date(call.startsAt.getTime() + call.durationMinutes * 60_000)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    "PRODID:-//Maison d'Elites//Member calls//EN",
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:member-call-${call.id}@${opts.host}`,
    `DTSTAMP:${stamp(opts.now ?? new Date())}`,
    `LAST-MODIFIED:${stamp(call.updatedAt)}`,
    `SEQUENCE:${Math.max(0, Math.floor(call.updatedAt.getTime() / 1000) - 1_700_000_000)}`,
    `DTSTART:${stamp(call.startsAt)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${icsText(call.title)}`,
    ...(call.description.trim() ? [`DESCRIPTION:${icsText(call.description.trim())}`] : []),
    ...(call.url ? [`URL:${call.url}`, `LOCATION:${icsText(call.url)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
