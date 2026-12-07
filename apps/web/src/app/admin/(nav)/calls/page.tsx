import { db } from '@mde/db'
import { EmptyState, Table, type Column } from '@mde/ui'
import { callTimeLabel, lengthLabel } from '@/member/calls/time'
import { requireStaff } from '@/server/guard'
import { listCallsForStaff } from '@/server/member-calls'
import { AdminPage } from '../_components/ui'
import { AddCallForm } from './forms'

export const dynamic = 'force-dynamic'

type Row = Awaited<ReturnType<typeof listCallsForStaff>>['upcoming'][number]

const COLUMNS: Column<Row>[] = [
  {
    key: 'call',
    header: 'Call',
    cell: (r) => (
      <>
        <a href={`/admin/calls/${r.id}`}>{r.title}</a>
        {r.cancelledAt ? (
          <div className="mt-1 inline-flex items-center gap-2 text-[12px] text-muted-2">
            <span aria-hidden className="size-[6px] rounded-full" style={{ background: 'var(--color-bad)' }} />
            Cancelled
          </div>
        ) : null}
      </>
    ),
  },
  {
    key: 'when',
    header: 'When',
    cell: (r) => <span className="whitespace-nowrap">{callTimeLabel(r.startsAt, 'Europe/Brussels')}</span>,
  },
  {
    key: 'length',
    header: 'Length',
    cell: (r) => <span className="whitespace-nowrap">{lengthLabel(r.durationMinutes)}</span>,
  },
  { key: 'going', header: 'Joining', align: 'right', cell: (r) => r.going },
  { key: 'notGoing', header: 'Cannot make it', align: 'right', cell: (r) => r.notGoing },
]

// Member calls (owner, 2026-12-07: members see the group calls in the platform and say if they are
// joining, instead of emailed invites). Admin and finance. Adding, editing and cancelling are audited;
// nobody is emailed. Not in the mockups; staff style.
export default async function MemberCallsAdminPage() {
  await requireStaff('money', '/admin/calls')
  const { upcoming, past } = await listCallsForStaff(db())
  return (
    <AdminPage
      title="Member calls"
      lead="Group calls members see on their Calls page. Members say if they are joining; nobody is emailed."
    >
      <section className="max-w-[860px] rounded-card border border-solid border-line bg-field p-6">
        <h2 className="m-0 mb-1 font-app text-[16px] font-semibold">Add a call</h2>
        <p className="mt-0 mb-4 text-[13px] text-muted-2">
          Enter the date and time in the time zone you pick. Members see it in their own time zone.
        </p>
        <AddCallForm />
      </section>

      <h2 className="mt-10 mb-4 font-app text-[16px] font-semibold">Coming up</h2>
      <Table
        dense
        caption="Calls coming up"
        columns={COLUMNS}
        rows={upcoming}
        rowKey={(r) => r.id}
        empty={<EmptyState body="No calls coming up. Add one above." />}
      />

      <h2 className="mt-10 mb-4 font-app text-[16px] font-semibold">Past calls</h2>
      <Table
        dense
        caption="Past calls"
        columns={COLUMNS}
        rows={past}
        rowKey={(r) => r.id}
        empty={<EmptyState body="No past calls yet." />}
      />
    </AdminPage>
  )
}
