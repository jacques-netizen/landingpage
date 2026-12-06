import { db } from '@mde/db'
import { EmptyState, Table, type Column } from '@mde/ui'
import { dollarsLabel, statusLabel } from '@/member/campaign-requests'
import { requireStaff } from '@/server/guard'
import { listQueue, QUEUE_FILTERS, queueCounts, syncLive, type QueueFilter } from '@/server/member-campaigns'
import { AdminPage } from '../_components/ui'

export const dynamic = 'force-dynamic'

type Row = Awaited<ReturnType<typeof listQueue>>[number]

const TABS: [QueueFilter, string][] = [
  ['review', 'To review'],
  ['waiting', 'Waiting for payment'],
  ['applications', 'Done-for-you applications'],
  ['done', 'Decided'],
]
const COLOURS = {
  good: 'var(--color-ok)',
  wait: 'var(--color-pending)',
  bad: 'var(--color-bad)',
  off: 'var(--color-muted)',
}
const day = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

const COLUMNS: Column<Row>[] = [
  {
    key: 'title',
    header: 'Request',
    cell: ({ r }) => (
      <>
        <a href={`/admin/member-campaigns/${r.id}`}>{r.title}</a>
        <div className="text-[12px] text-muted-2">{r.kind === 'large' ? 'Done-for-you application' : 'Self-serve'}</div>
      </>
    ),
  },
  {
    key: 'member',
    header: 'Member',
    cell: ({ email, name }) => (
      <>
        {name ?? email}
        {name ? <div className="text-[12px] text-muted-2">{email}</div> : null}
      </>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    cell: ({ r }) => {
      const s = statusLabel(r.status)
      return (
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          <span aria-hidden className="size-[6px] rounded-full" style={{ background: COLOURS[s.tone] }} />
          {s.label}
        </span>
      )
    },
  },
  {
    key: 'budget',
    header: 'Budget',
    align: 'right',
    cell: ({ r }) =>
      r.kind === 'large' ? <span className="text-muted-2">{r.brief}</span> : dollarsLabel(r.budgetCents),
  },
  { key: 'date', header: 'Started', cell: ({ r }) => <span className="whitespace-nowrap">{day(r.createdAt)}</span> },
]

// Member campaigns (owner, 2026-12-06): members' own campaigns to approve once paid, the ones still
// waiting for payment, done-for-you applications to answer, and the ones already decided. Admin and
// finance only. Not in the mockups; staff style.
export default async function MemberCampaignsQueue({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireStaff('money', '/admin/member-campaigns')
  const { show } = await searchParams
  const filter: QueueFilter = show && Object.hasOwn(QUEUE_FILTERS, show) ? (show as QueueFilter) : 'review'
  const d = db()
  await syncLive(d)
  const [rows, counts] = await Promise.all([listQueue(d, filter), queueCounts(d)])
  return (
    <AdminPage
      title="Member campaigns"
      lead="Members' own campaigns and done-for-you applications. Approve a paid campaign to create its draft."
    >
      <nav aria-label="Show" className="mb-6 flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <a
            key={key}
            href={`/admin/member-campaigns?show=${key}`}
            aria-current={filter === key ? 'page' : undefined}
            className={
              filter === key
                ? 'inline-flex h-9 items-center rounded-pill bg-ink px-4 text-[13px] font-medium text-white no-underline hover:text-white'
                : 'inline-flex h-9 items-center rounded-pill border border-solid border-sand bg-field px-4 text-[13px] font-medium text-ink no-underline'
            }
          >
            {label} ({counts[key]})
          </a>
        ))}
      </nav>
      <Table
        dense
        caption="Member campaign requests"
        rows={rows}
        rowKey={({ r }) => r.id}
        columns={COLUMNS}
        empty={
          <EmptyState
            body={
              filter === 'review'
                ? 'No paid campaigns waiting for review.'
                : filter === 'applications'
                  ? 'No new done-for-you applications.'
                  : 'Nothing here.'
            }
          />
        }
      />
    </AdminPage>
  )
}
