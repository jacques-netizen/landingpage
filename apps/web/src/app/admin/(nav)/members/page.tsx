import { db } from '@mde/db'
import { Button, EmptyState, Input, Table, type Column } from '@mde/ui'
import { requireStaff } from '@/server/guard'
import { listMembers } from '@/server/members-admin'
import { AdminPage } from '../_components/ui'
import { AddMemberForm, RemoveMember } from './forms'

export const dynamic = 'force-dynamic'

type Row = Awaited<ReturnType<typeof listMembers>>[number]

const STATUS: Record<string, { label: string; colour: string }> = {
  active: { label: 'Active', colour: 'var(--color-ok)' },
  past_due: { label: 'Payment due', colour: 'var(--color-pending)' },
  cancelled: { label: 'Ended', colour: 'var(--color-muted)' },
}
const SOURCE: Record<string, string> = { staff: 'Added by staff', whop: 'Whop' }
const day = (d: Date | null) =>
  d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : null

const COLUMNS: Column<Row>[] = [
  {
    key: 'member',
    header: 'Member',
    cell: (r) => (
      <>
        <a href={`/admin/creators/${r.userId}`}>{r.name ?? r.username ?? r.email}</a>
        {r.name || r.username ? <div className="text-[12px] text-muted-2">{r.email}</div> : null}
        {r.note ? <div className="mt-1 max-w-[280px] text-[12px] text-muted-2">{r.note}</div> : null}
      </>
    ),
  },
  { key: 'source', header: 'Source', cell: (r) => SOURCE[r.source] ?? r.source },
  {
    key: 'status',
    header: 'Status',
    cell: (r) => {
      const s = STATUS[r.status] ?? { label: r.status, colour: 'var(--color-muted)' }
      return (
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          <span aria-hidden className="size-[6px] rounded-full" style={{ background: s.colour }} />
          {s.label}
        </span>
      )
    },
  },
  { key: 'since', header: 'Since', cell: (r) => <span className="whitespace-nowrap">{day(r.since)}</span> },
  {
    key: 'end',
    header: 'Period end',
    cell: (r) => <span className="whitespace-nowrap">{day(r.periodEnd) ?? 'No end date'}</span>,
  },
  {
    key: 'actions',
    header: '',
    align: 'right',
    cell: (r) =>
      r.status === 'cancelled' ? null : (
        <RemoveMember userId={r.userId} email={r.email} fromWhop={r.source === 'whop'} />
      ),
  },
]

// Members (owner, 2026-12-06): everyone with a membership, from Whop or added by hand. Admin and finance
// only. Adding and removing are audited and tell the member. Not in the mockups; staff style.
export default async function MembersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireStaff('money', '/admin/members')
  const { q } = await searchParams
  const rows = await listMembers(db(), q)
  return (
    <AdminPage title="Members" lead="People with a membership. Add someone by email, or end a membership.">
      <section className="max-w-[860px] rounded-card border border-solid border-line bg-field p-6">
        <h2 className="m-0 mb-1 font-app text-[16px] font-semibold">Add a member</h2>
        <p className="mt-0 mb-4 text-[13px] text-muted-2">
          If no account uses this email yet, one is made for them with no password. They are emailed how to sign in with
          an emailed link and can then set their own password on their profile.
        </p>
        <AddMemberForm />
      </section>

      <form role="search" action="/admin/members" className="mt-10 mb-6 flex max-w-[520px] gap-3">
        <Input name="q" defaultValue={q} aria-label="Search members" placeholder="Name or email" className="h-10" />
        <Button type="submit" variant="secondary" size="sm">
          Search
        </Button>
      </form>
      <Table
        dense
        caption="Members"
        columns={COLUMNS}
        rows={rows}
        rowKey={(r) => r.userId}
        empty={<EmptyState body={q ? `No member matches "${q}".` : 'No members yet. Add the first one above.'} />}
      />
    </AdminPage>
  )
}
