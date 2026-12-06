import { db } from '@mde/db'
import { formatDollars } from '@mde/money/dollars'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { z } from 'zod'
import { dollarsLabel, percentLabel, statusLabel } from '@/member/campaign-requests'
import { requireStaff } from '@/server/guard'
import { campaignCardPaymentEnabled, centsToDecimal } from '@/server/member-billing'
import { getRequestForStaff, platformNames, requestHistory, syncLive } from '@/server/member-campaigns'
import { AdminPage } from '../../_components/ui'
import { ReviewForm } from '../forms'

export const dynamic = 'force-dynamic'

const isId = z.uuid()
const when = (d: Date) =>
  d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  })

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[220px_1fr] gap-4 border-0 border-t border-solid border-line py-3 text-[14px] max-sm:grid-cols-1 max-sm:gap-1">
      <dt className="text-muted-2">{label}</dt>
      <dd className="m-0 min-w-0 break-words">{children}</dd>
    </div>
  )
}

function Box({ children }: { children: ReactNode }) {
  return (
    <section className="mt-8 max-w-[720px] rounded-card border border-solid border-line bg-field p-6">
      {children}
    </section>
  )
}

// One member campaign request for staff: what the member asked for and paid, the decision forms for its
// status, the next steps after approval, and everything that happened to it (from the audit log).
export default async function MemberCampaignReview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isId.safeParse(id).success) notFound()
  await requireStaff('money', `/admin/member-campaigns/${id}`)
  const d = db()
  await syncLive(d)
  const row = await getRequestForStaff(d, id)
  if (!row) notFound()
  const { r } = row
  const history = await requestHistory(d, id, true)
  const s = statusLabel(r.status)
  const large = r.kind === 'large'

  return (
    <AdminPage
      title={r.title}
      lead={`${large ? 'Done-for-you application' : 'Self-serve campaign'} from ${row.name ? `${row.name} (${row.email})` : row.email}. ${s.label}.`}
    >
      <a href="/admin/member-campaigns" className="mb-6 inline-block text-[13px]">
        ← Member campaigns
      </a>
      <dl className="m-0 max-w-[860px]">
        {large ? (
          <>
            <Fact label="Company or brand">{r.company}</Fact>
            <Fact label="Goal">
              <span className="whitespace-pre-line">{r.goal}</span>
            </Fact>
            <Fact label="Budget range">{r.brief}</Fact>
            <Fact label="Phone or contact">{r.phone}</Fact>
            <Fact label="Link">
              {r.contentUrl ? (
                <a href={r.contentUrl} target="_blank" rel="noopener noreferrer nofollow">
                  {r.contentUrl}
                </a>
              ) : (
                'None given'
              )}
            </Fact>
          </>
        ) : (
          <>
            <Fact label="What it is for">
              <span className="whitespace-pre-line">{r.brief}</span>
            </Fact>
            <Fact label="Source content">
              {r.contentUrl ? (
                <a href={r.contentUrl} target="_blank" rel="noopener noreferrer nofollow">
                  {r.contentUrl}
                </a>
              ) : null}
            </Fact>
            <Fact label="Platforms">{platformNames(r.platforms)}</Fact>
            <Fact label="Member paid">{formatDollars(r.budgetCents)}</Fact>
            <Fact label={`Platform fee (${percentLabel(r.feeBps)}, frozen)`}>{formatDollars(r.feeCents)}</Fact>
            <Fact label="Clipper budget">{formatDollars(r.creatorBudgetCents)}</Fact>
            <Fact label="Rate per 1,000 views">
              {r.rateCentsPer1000 ? dollarsLabel(r.rateCentsPer1000) : 'No preference given'}
            </Fact>
            <Fact label="Payment">
              {r.paidAt
                ? `Paid ${when(r.paidAt)} UTC${r.whopPaymentId ? `, Whop payment ${r.whopPaymentId}` : ', recorded by staff'}`
                : 'Not paid yet'}
            </Fact>
          </>
        )}
        {r.staffNote ? <Fact label="Note the member sees">{r.staffNote}</Fact> : null}
      </dl>

      {!large && (r.status === 'awaiting_payment' || r.status === 'draft') ? (
        <>
          {!campaignCardPaymentEnabled() ? (
            <Box>
              <p className="m-0 mb-4 text-[13px] text-muted-2">
                Card payment is off, so the member was told the team will send an invoice. Once the money arrives,
                record it here with its reference.
              </p>
              <ReviewForm id={r.id} kind="paid" />
            </Box>
          ) : (
            <p className="mt-8 max-w-[720px] text-[13px] text-muted-2">
              Waiting for the member to pay {formatDollars(r.budgetCents)} by card on Whop. It is marked paid
              automatically when Whop confirms the exact amount.
            </p>
          )}
          <Box>
            <ReviewForm id={r.id} kind="reject" />
          </Box>
        </>
      ) : null}

      {!large && r.status === 'paid' ? (
        <>
          <Box>
            <p className="m-0 mb-4 text-[13px] text-muted-2">
              Approving creates a client for the member (or reuses theirs) and a draft campaign with the clipper budget
              of {formatDollars(r.creatorBudgetCents)}. It does not record any funding.
            </p>
            <ReviewForm
              id={r.id}
              kind="approve"
              defaultRate={r.rateCentsPer1000 ? centsToDecimal(r.rateCentsPer1000) : ''}
            />
          </Box>
          <Box>
            <ReviewForm id={r.id} kind="reject" />
          </Box>
        </>
      ) : null}

      {!large && r.campaignId && (r.status === 'approved' || r.status === 'live') ? (
        <Box>
          <h3 className="m-0 mb-3 font-app text-[15px] font-semibold">
            {r.status === 'live' ? 'The campaign is live' : 'Next steps'}
          </h3>
          {r.status === 'approved' ? (
            <ol className="m-0 flex flex-col gap-2 pl-5 text-[14px] leading-[1.5]">
              <li>
                Finish the draft in the <a href={`/admin/campaigns/${r.campaignId}`}>campaign builder</a>: cover image,
                rules text and anything else it needs.
              </li>
              <li>
                Record the client funding the normal way on the{' '}
                {row.clientId ? <a href={`/admin/clients/${row.clientId}`}>client page</a> : 'client page'}:{' '}
                {formatDollars(r.creatorBudgetCents)} for the clipper budget, with the reference{' '}
                {r.whopPaymentId ?? 'of the invoice'}. The platform fee of {formatDollars(r.feeCents)} is not part of
                the budget and is not recorded here.
              </li>
              <li>Publish it. This request shows Live to the member once the campaign is live.</li>
            </ol>
          ) : (
            <p className="m-0 text-[14px]">
              <a href={`/admin/campaigns/${r.campaignId}`}>Open the campaign</a>
            </p>
          )}
        </Box>
      ) : null}

      {!large && r.status === 'rejected' && r.paidAt ? (
        <Box>
          <p className="m-0 mb-4 text-[14px]">
            Refund {formatDollars(r.budgetCents)} to the member
            {r.whopPaymentId ? ` in Whop (payment ${r.whopPaymentId})` : ' the way they paid'}. Nothing is refunded
            automatically. Then record it here.
          </p>
          <ReviewForm id={r.id} kind="refunded" />
        </Box>
      ) : null}

      {large && r.status === 'submitted' ? (
        <Box>
          <ReviewForm id={r.id} kind="contacted" />
        </Box>
      ) : null}

      <section className="mt-12 max-w-[860px]">
        <h2 className="m-0 mb-4 font-app text-[16px] font-semibold">History</h2>
        {history.length === 0 ? (
          <p className="m-0 text-[13px] text-muted-2">Nothing recorded yet.</p>
        ) : (
          <ol className="m-0 list-none p-0">
            {history.map((h, i) => (
              <li
                key={i}
                className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-0 border-t border-solid border-line py-3 text-[14px]"
              >
                <span>
                  {h.label}
                  {typeof h.detail?.reference === 'string' ? `, reference ${h.detail.reference}` : ''}
                  {typeof h.detail?.paymentId === 'string' ? `, ${h.detail.paymentId}` : ''}
                  {typeof h.detail?.note === 'string' ? `: ${h.detail.note}` : ''}
                </span>
                <span className="text-[13px] text-muted-2">{when(h.at)} UTC</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </AdminPage>
  )
}
