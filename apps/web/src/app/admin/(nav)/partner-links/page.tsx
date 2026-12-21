import { env } from '@mde/config'
import { db, tables } from '@mde/db'
import { formatDollars } from '@mde/money/dollars'
import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import { requireStaff } from '@/server/guard'
import { partnerLinkStats } from '@/server/partner-links'
import { hasAccess } from '@/server/viewer'
import { AdminPage } from '../_components/ui'
import { ArchiveLink, CopyLink, NewLinkForm } from './forms'

export const dynamic = 'force-dynamic'

// Partner links (owner, 2026-12-21: "set up a referral link system", for communities like ClipLaunch).
// Tracking only: no money moves. Not in the mockups; staff style, like Developers.
const num = (n: number) => n.toLocaleString('en-US')

export default async function PartnerLinksPage() {
  const viewer = await requireStaff('staff', '/admin/partner-links')
  const admin = hasAccess(viewer, 'admin')
  const [links, campaigns] = await Promise.all([
    partnerLinkStats(),
    admin
      ? db()
          .select({ id: tables.campaigns.id, title: tables.campaigns.title })
          .from(tables.campaigns)
          .where(
            and(
              inArray(tables.campaigns.status, ['live', 'closing', 'draft', 'awaiting_funding']),
              eq(tables.campaigns.demo, false),
              isNull(tables.campaigns.deletedAt),
            ),
          )
          .orderBy(desc(tables.campaigns.createdAt))
      : Promise.resolve([]),
  ])
  const base = env().APP_URL.replace(/\/$/, '')
  return (
    <AdminPage
      title="Partner links"
      lead="A link for each community that brings clippers in. Sign-ups and campaign joins through it are counted here, with their posts, views and earnings. Tracking only: no money moves."
    >
      {admin ? (
        <section className="max-w-[860px] rounded-card border border-solid border-line bg-field p-6">
          <h2 className="m-0 mb-4 font-app text-[16px] font-semibold">New link</h2>
          <NewLinkForm campaigns={campaigns} base={base} />
          <p className="mt-4 mb-0 text-[12px] text-muted-2">
            A link for every campaign opens sign-up. A link for one campaign opens that campaign. It is remembered for
            30 days, and each clipper counts for the first link they came through.
          </p>
        </section>
      ) : null}

      <section className="mt-8 max-w-[860px]">
        <h2 className="m-0 mb-3 font-app text-[16px] font-semibold">Links</h2>
        {links.length === 0 ? (
          <p className="m-0 text-[14px] text-muted-2">No partner links yet.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {links.map((l) => {
              const url = `${base}/p/${l.code}`
              return (
                <li
                  key={l.id}
                  className={`rounded-[12px] border border-solid border-line bg-field px-4 py-3 ${l.archivedAt ? 'opacity-60' : ''}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <b className="text-[14px]">{l.partner}</b>{' '}
                      <span className="text-[12px] text-muted-2">
                        {l.campaignTitle ?? 'Every campaign'}
                        {l.archivedAt ? ' · Archived' : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      {l.archivedAt ? null : <CopyLink url={url} />}
                      {admin && !l.archivedAt ? <ArchiveLink id={l.id} label={`${l.partner}'s link`} /> : null}
                    </div>
                  </div>
                  <div className="mt-1 break-all text-[12px] text-muted">
                    <code>{url}</code>
                  </div>
                  <dl className="m-0 mt-3 grid grid-cols-6 gap-2 text-[12px] max-md:grid-cols-3">
                    {(
                      [
                        ['Sign-ups', num(l.signUps)],
                        ['Campaign joins', num(l.joins)],
                        ['Clippers', num(l.clippers)],
                        ['Posts', `${num(l.approvedPosts)} of ${num(l.posts)} approved`],
                        ['Views', num(l.views)],
                        ['Earned', formatDollars(l.earnedCents)],
                      ] as const
                    ).map(([k, v]) => (
                      <div key={k} className="rounded-[8px] bg-field-2 px-3 py-2">
                        <dt className="text-muted-2">{k}</dt>
                        <dd className="m-0 mt-0.5 text-[14px] font-semibold text-ink">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </AdminPage>
  )
}
