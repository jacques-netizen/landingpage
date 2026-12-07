import { db } from '@mde/db'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { callTimeLabel, lengthLabel, utcToZoned } from '@/member/calls/time'
import { requireStaff } from '@/server/guard'
import { isId } from '@/server/input'
import { callEnd, callForStaff } from '@/server/member-calls'
import { AdminPage } from '../../_components/ui'
import { CancelCall, EditCallForm } from '../forms'

export const dynamic = 'force-dynamic'

const ZONE = 'Europe/Brussels'

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 max-w-[860px] rounded-card border border-solid border-line bg-field p-6">
      <h2 className="m-0 mb-4 font-app text-[16px] font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function People({
  people,
  empty,
}: {
  people: { userId: string; email: string; name: string | null }[]
  empty: string
}) {
  if (!people.length) return <p className="m-0 text-[13px] text-muted-2">{empty}</p>
  return (
    <ul className="m-0 list-none p-0">
      {people.map((p) => (
        <li key={p.userId} className="border-0 border-t border-solid border-line py-2 text-[14px] first:border-t-0">
          <a href={`/admin/creators/${p.userId}`}>{p.name ?? p.email}</a>
          {p.name ? <span className="ml-2 text-[12px] text-muted-2">{p.email}</span> : null}
        </li>
      ))}
    </ul>
  )
}

// One member call for staff: who is joining and who cannot, the edit form and Cancel call.
export default async function MemberCallAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isId(id)) notFound()
  await requireStaff('money', `/admin/calls/${id}`)
  const found = await callForStaff(db(), id)
  if (!found) notFound()
  const { call, going, notGoing } = found
  const over = callEnd(call) <= new Date()
  const { date, time } = utcToZoned(call.startsAt, ZONE)
  const state = call.cancelledAt ? 'Cancelled.' : over ? 'This call is over.' : 'Coming up.'
  return (
    <AdminPage
      title={call.title}
      lead={`${callTimeLabel(call.startsAt, ZONE)}, ${lengthLabel(call.durationMinutes)}. ${state}`}
      actions={call.cancelledAt ? null : <CancelCall id={call.id} title={call.title} />}
    >
      <a href="/admin/calls" className="mb-2 inline-block text-[13px]">
        ← Member calls
      </a>

      <Box title={`Joining (${going.length})`}>
        <People people={going} empty="Nobody has said they are joining yet." />
      </Box>
      <Box title={`Cannot make it (${notGoing.length})`}>
        <People people={notGoing} empty="Nobody has said they cannot make it." />
      </Box>

      {call.cancelledAt ? null : (
        <Box title="Change this call">
          <p className="mt-0 mb-4 text-[13px] text-muted-2">
            Shown in Brussels time. Answers members already gave stay as they are. Nobody is emailed.
          </p>
          <EditCallForm
            id={call.id}
            defaults={{
              title: call.title,
              description: call.description,
              date,
              time,
              zone: ZONE,
              duration: String(call.durationMinutes),
              joinUrl: call.joinUrl ?? '',
            }}
          />
        </Box>
      )}
    </AdminPage>
  )
}
