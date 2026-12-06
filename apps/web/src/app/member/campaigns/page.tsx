import type { Metadata } from 'next'
import { db, getSettings } from '@mde/db'
import { StatusDot } from '@/components/app-ui'
import { dollarsLabel, statusLabel } from '@/member/campaign-requests'
import { MemberFrame } from '@/member/frame'
import { requireMember } from '@/server/member'
import { membershipCheckoutEnabled } from '@/server/member-billing'
import { listMyRequests, syncLive } from '@/server/member-campaigns'
import { ManageBillingButton } from './forms'
import { dayLabel, glassButton, goldButton, hairTop, Headline, muted, Page, sectionTitle } from './ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: "Campaigns | Maison d'Élites", robots: { index: false, follow: false } }

// The member's campaigns (owner, 2026-12-06): their own campaigns and done-for-you applications, each with
// its status in plain words, and the two ways to start one.
export default async function MemberCampaignsPage() {
  const { viewer, membership } = await requireMember('/member/campaigns')
  const d = db()
  await syncLive(d, viewer.id)
  const [rows, settings] = await Promise.all([listMyRequests(d, viewer.id), getSettings(d)])
  const min = dollarsLabel(settings.member_campaign_min_cents)

  return (
    <MemberFrame active="campaigns">
      <Page>
        <Headline
          title="Campaigns"
          em="clippers post your content."
          lead={`Set up your own campaign from a ${min} budget, or apply for a campaign the team runs for you.`}
        />
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="/member/campaigns/new" className={goldButton}>
            Set up a campaign <span aria-hidden>→</span>
          </a>
          <a href="/member/campaigns/large" className={glassButton}>
            Apply for a done-for-you campaign
          </a>
        </div>

        <section aria-labelledby="yours" className="mt-16 max-w-[820px]">
          <h2 id="yours" className={sectionTitle}>
            Your campaigns
          </h2>
          {rows.length === 0 ? (
            <div className={`${hairTop} mt-6 pt-6`}>
              <p className={`m-0 text-[15px] ${muted}`}>
                You have not set up a campaign yet. Start one above and it will show here.
              </p>
            </div>
          ) : (
            <ul className="mt-6 mb-0 list-none p-0">
              {rows.map((r) => {
                const s = statusLabel(r.status)
                return (
                  <li key={r.id} className={`${hairTop} last:border-b`}>
                    <a
                      href={`/member/campaigns/${r.id}`}
                      className="group flex items-center justify-between gap-6 py-5 text-[var(--t-text)] no-underline"
                    >
                      <span className="min-w-0">
                        <span className="block text-[16px] font-semibold break-words group-hover:text-[var(--t-accent-ink)]">
                          {r.title}
                        </span>
                        <span className={`mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] ${muted}`}>
                          <StatusDot tone={s.tone}>{s.label}</StatusDot>
                          <span>
                            {r.kind === 'large' ? 'Done-for-you application' : `Budget ${dollarsLabel(r.budgetCents)}`},
                            started {dayLabel(r.createdAt)}
                          </span>
                        </span>
                      </span>
                      <span
                        aria-hidden
                        className={`flex-none text-[20px] ${muted} group-hover:text-[var(--t-accent-ink)]`}
                      >
                        →
                      </span>
                    </a>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {membership?.source === 'whop' && membership.whopMembershipId && membershipCheckoutEnabled() ? (
          <section aria-labelledby="billing" className="mt-16 max-w-[820px]">
            <h2 id="billing" className={sectionTitle}>
              Your membership
            </h2>
            <div className={`${hairTop} mt-6 flex flex-wrap items-center justify-between gap-4 pt-6`}>
              <p className={`m-0 text-[15px] ${muted}`}>Change your card or cancel your membership on Whop.</p>
              <ManageBillingButton />
            </div>
          </section>
        ) : null}
      </Page>
    </MemberFrame>
  )
}
