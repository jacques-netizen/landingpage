import { env } from '@mde/config'
import { db } from '@mde/db'
import { isId } from '@/server/input'
import { callIcs } from '@/member/calls/ics'
import { requireMember } from '@/server/member'
import { memberCall } from '@/server/member-calls'
import { rateLimit, tooManyRequests } from '@/server/rate-limit'

export const dynamic = 'force-dynamic'

const notFound = () =>
  new Response('That call could not be found.', {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  })

// "Add to my calendar": one call as an .ics file, for a member who said they are joining. A published
// event with no organizer or attendees, so no calendar app sends an invite (owner, 2026-12-07).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { viewer } = await requireMember('/member/calls')
  if (!isId(id)) return notFound()
  if (!(await rateLimit(`member-call-ics:${viewer.id}`, 60, 3600))) return tooManyRequests(600)
  const found = await memberCall(db(), viewer.id, id)
  if (!found || found.call.cancelled || found.call.mine !== 'going') return notFound()
  const base = env().APP_URL.replace(/\/$/, '')
  const { row, call } = found
  const page = `${base}/member/calls#call-${row.id}`
  const body = callIcs(
    {
      id: row.id,
      title: row.title,
      description: [row.description.trim(), call.joinUrl ? `Join the call: ${call.joinUrl}` : '', `Details: ${page}`]
        .filter(Boolean)
        .join('\n\n'),
      startsAt: row.startsAt,
      durationMinutes: row.durationMinutes,
      url: call.joinUrl ?? page,
      updatedAt: row.updatedAt,
    },
    { host: new URL(base).host },
  )
  return new Response(body, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': `attachment; filename="member-call-${row.startsAt.toISOString().slice(0, 10)}.ics"`,
      'cache-control': 'private, no-store',
    },
  })
}
