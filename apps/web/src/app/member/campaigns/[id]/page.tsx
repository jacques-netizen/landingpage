import type { Metadata } from 'next'
import { db } from '@mde/db'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { StatusDot } from '@/components/app-ui'
import { dollarsLabel, percentLabel, splitLine, statusLabel } from '@/member/campaign-requests'
import { MemberFrame } from '@/member/frame'
import { requireMember } from '@/server/member'
import { campaignCardPaymentEnabled } from '@/server/member-billing'
import { getMyRequest, platformNames, publishedReportPath, requestHistory, syncLive } from '@/server/member-campaigns'
import { PayButton } from '../forms'
import {
  BackLink,
  Banner,
  dayLabel,
  Fact,
  goldButton,
  hairTop,
  Headline,
  muted,
  Page,
  quietLink,
  sectionTitle,
} from '../ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: "Campaign | Maison d'Élites", robots: { index: false, follow: false } }

const isId = z.uuid()

// One member campaign or done-for-you application: what was asked for, the budget split, paying, what the
// team said, what happened so far, and the live report once there is one.
export default async function MemberCampaignPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ saved?: string; sent?: string; paid?: string }>
}) {
  const [{ id }, q] = await Promise.all([params, searchParams])
  if (!isId.safeParse(id).success) notFound()
  const { viewer } = await requireMember(`/member/campaigns/${id}`)
  const d = db()
  await syncLive(d, viewer.id)
  const r = await getMyRequest(d, viewer.id, id)
  if (!r) notFound()
  const [history, report] = await Promise.all([
    requestHistory(d, r.id),
    r.campaignId ? publishedReportPath(d, r.campaignId) : Promise.resolve(null),
  ])
  const s = statusLabel(r.status)
  const large = r.kind === 'large'
  const waiting = r.status === 'awaiting_payment' || r.status === 'draft'

  return (
    <MemberFrame active="campaigns">
      <Page>
        <BackLink href="/member/campaigns">Campaigns</BackLink>
        {q.saved === '1' && waiting ? (
          <Banner kind="ok">Your campaign is saved. Pay the budget to send it to the team.</Banner>
        ) : null}
        {q.sent === '1' && large ? (
          <Banner kind="ok">Your application was sent. The team will get in touch with you.</Banner>
        ) : null}
        {q.paid === '1' && waiting ? (
          <Banner kind="info">
            Thank you. We are waiting for Whop to confirm your payment. Refresh this page in a minute.
          </Banner>
        ) : null}
        <Headline title={r.title} />
        <div className={`mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] ${muted}`}>
          <StatusDot tone={s.tone}>{s.label}</StatusDot>
          <span>
            {large ? 'Done-for-you application' : 'Your campaign'}, started {dayLabel(r.createdAt)}
          </span>
        </div>

        {!large && waiting ? (
          <section aria-labelledby="pay" className="mt-14 max-w-[820px]">
            <h2 id="pay" className={sectionTitle}>
              Pay the budget
            </h2>
            <p className="mt-4 mb-0 font-serif text-[22px] leading-[1.3]">{splitLine(r.budgetCents, r.feeBps, 0)}</p>
            <div className="mt-6">
              {campaignCardPaymentEnabled() ? (
                <PayButton id={r.id} label={`Pay ${dollarsLabel(r.budgetCents)}`} />
              ) : (
                <p className={`m-0 max-w-[560px] text-[15px] leading-[1.6] ${muted}`}>
                  Card payment is not switched on yet. The team will send you an invoice.
                </p>
              )}
            </div>
          </section>
        ) : null}

        {r.staffNote ? (
          <section aria-labelledby="note" className="mt-14 max-w-[820px]">
            <h2 id="note" className={sectionTitle}>
              Note from the team
            </h2>
            <p className="mt-4 mb-0 max-w-[640px] text-[15px] leading-[1.6] break-words whitespace-pre-line">
              {r.staffNote}
            </p>
          </section>
        ) : null}

        {r.campaignId && (r.status === 'live' || report) ? (
          <section aria-labelledby="report" className="mt-14 max-w-[820px]">
            <h2 id="report" className={sectionTitle}>
              Report
            </h2>
            {report ? (
              <a href={report} className={`${goldButton} mt-5`}>
                See your campaign report <span aria-hidden>→</span>
              </a>
            ) : (
              <p className={`mt-4 mb-0 text-[15px] ${muted}`}>Your report shows here once the team publishes it.</p>
            )}
          </section>
        ) : null}

        <section aria-labelledby="details" className="mt-14 max-w-[820px]">
          <h2 id="details" className={sectionTitle}>
            Details
          </h2>
          <dl className="mt-6 mb-0">
            {large ? (
              <>
                <Fact label="Company or brand">{r.company}</Fact>
                <Fact label="Goal">
                  <span className="whitespace-pre-line">{r.goal}</span>
                </Fact>
                <Fact label="Budget range">{r.brief}</Fact>
                <Fact label="How to reach you">{r.phone}</Fact>
                {r.contentUrl ? (
                  <Fact label="Link">
                    <a href={r.contentUrl} target="_blank" rel="noopener noreferrer nofollow" className={quietLink}>
                      {r.contentUrl}
                    </a>
                  </Fact>
                ) : null}
              </>
            ) : (
              <>
                <Fact label="What it is for">
                  <span className="whitespace-pre-line">{r.brief}</span>
                </Fact>
                {r.contentUrl ? (
                  <Fact label="Source content">
                    <a href={r.contentUrl} target="_blank" rel="noopener noreferrer nofollow" className={quietLink}>
                      {r.contentUrl}
                    </a>
                  </Fact>
                ) : null}
                <Fact label="Platforms">{platformNames(r.platforms)}</Fact>
                <Fact label="Budget">{dollarsLabel(r.budgetCents)}</Fact>
                <Fact label={`Platform fee (${percentLabel(r.feeBps)})`}>{dollarsLabel(r.feeCents)}</Fact>
                <Fact label="Paid to clippers">{dollarsLabel(r.creatorBudgetCents)}</Fact>
                <Fact
                  label={
                    r.status === 'approved' || r.status === 'live'
                      ? 'Rate per 1,000 views'
                      : 'Preferred rate per 1,000 views'
                  }
                >
                  {r.rateCentsPer1000 ? dollarsLabel(r.rateCentsPer1000) : 'Not given. The team sets the rate.'}
                </Fact>
              </>
            )}
            <div className={hairTop} />
          </dl>
        </section>

        <section aria-labelledby="history" className="mt-14 max-w-[820px]">
          <h2 id="history" className={sectionTitle}>
            What happened so far
          </h2>
          {history.length === 0 ? (
            <p className={`mt-4 mb-0 text-[15px] ${muted}`}>Nothing yet.</p>
          ) : (
            <ol className="mt-6 mb-0 list-none p-0">
              {history.map((h, i) => (
                <li
                  key={i}
                  className={`${hairTop} flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 last:border-b`}
                >
                  <span className="text-[15px]">{h.label}</span>
                  <span className={`text-[13px] ${muted}`}>{dayLabel(h.at)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </Page>
    </MemberFrame>
  )
}
