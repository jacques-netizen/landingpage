import type { Metadata } from 'next'
import { db, getSettings } from '@mde/db'
import { StatusDot } from '@/components/app-ui'
import { MemberFrame } from '@/member/frame'
import { memberHome } from '@/member/home-data'
import { priceLabel, requestStatus } from '@/member/progress'
import { requireMember } from '@/server/member'
import { nextMemberCall } from '@/server/member-calls'
import { CallTime } from './calls/calendar'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: "Member home | Maison d'Élites", robots: { index: false, follow: false } }

const day = (d: Date) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

const goldButton =
  'inline-flex h-11 items-center gap-2 rounded-[14px] bg-gold-soft px-[22px] text-[14px] font-bold text-ink no-underline hover:text-ink'
const quietLink = 'text-[14px] font-semibold text-[var(--t-text)] underline-offset-4 hover:underline'
const sectionTitle = 'm-0 font-serif text-[30px] leading-[1.1] font-normal max-sm:text-[26px]'

// The member home: a welcome, the next lesson and overall progress, the three doors, and the latest
// campaign request. Not in the mockups; built in the app screens' style with the mockups' serif.
export default async function MemberHomePage() {
  const { viewer } = await requireMember('/member')
  const [{ progress, latest }, settings, call] = await Promise.all([
    memberHome(viewer.id),
    getSettings(db()),
    nextMemberCall(db(), viewer.id),
  ])
  const name = viewer.name?.trim() || null
  const pct = progress.totalLessons ? Math.floor((progress.doneLessons * 100) / progress.totalLessons) : 0

  const doors = [
    {
      href: '/member/modules',
      title: 'Modules',
      line: 'Step by step written lessons, with templates, checklists and worksheets you can use the same day.',
    },
    {
      href: '/member/campaigns',
      title: 'Campaigns',
      line: `Launch your own campaign from a ${priceLabel(settings.member_campaign_min_cents)} budget, or apply for a done-for-you campaign.`,
    },
    {
      href: '/member/coaching',
      title: 'Coaching',
      line: 'Group and one to one coaching, for when you want more help.',
    },
  ]

  return (
    <MemberFrame active="home">
      <div className="px-4 pt-6 pb-10 max-sm:px-2 max-sm:pt-4">
        <header className="max-w-[720px]">
          <h1 className="m-0 font-serif text-[56px] leading-[1] font-normal tracking-[-0.02em] max-sm:text-[38px]">
            {name ? `Welcome back, ${name}.` : 'Welcome back.'}
            <br />
            <em>{progress.fresh ? 'Start with the first lesson.' : 'Pick up where you left off.'}</em>
          </h1>
          <p className="mt-5 mb-0 max-w-[560px] text-[15px] leading-[1.6] text-[var(--t-muted)]">
            Your modules, your campaigns and coaching, all in one place.
          </p>
        </header>

        <section aria-labelledby="continue" className="mt-14 max-w-[820px]">
          <h2 id="continue" className={sectionTitle}>
            Continue where you left off
          </h2>
          {progress.totalLessons === 0 ? (
            <p className="mt-4 mb-0 text-[15px] text-[var(--t-muted)]">No lessons to show right now.</p>
          ) : progress.next ? (
            <div className="mt-6 flex flex-wrap items-end justify-between gap-6 border-0 border-t border-solid border-[var(--t-hair)] pt-6">
              <div className="min-w-0">
                <p className="m-0 text-[13px] text-[var(--t-muted)]">{progress.next.moduleTitle}</p>
                <p className="mt-2 mb-0 font-serif text-[26px] leading-[1.15]">{progress.next.lessonTitle}</p>
              </div>
              <a href={progress.next.href} className={goldButton}>
                {progress.fresh ? 'Start lesson' : 'Open lesson'} <span aria-hidden>→</span>
              </a>
            </div>
          ) : (
            <div className="mt-6 border-0 border-t border-solid border-[var(--t-hair)] pt-6">
              <p className="m-0 font-serif text-[26px] leading-[1.15]">You have finished every lesson.</p>
              <p className="mt-2 mb-0 text-[14px] text-[var(--t-muted)]">
                Go back to any module to use its templates and checklists again.{' '}
                <a href="/member/modules" className={quietLink}>
                  See the modules
                </a>
              </p>
            </div>
          )}
          {progress.totalLessons > 0 ? (
            <div className="mt-8">
              <p className="m-0 text-[14px] text-[var(--t-muted)]">
                You have finished {progress.doneLessons} of {progress.totalLessons} lessons and {progress.modulesDone}{' '}
                of {progress.totalModules} modules.
              </p>
              <div
                role="progressbar"
                aria-label="Lessons finished"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                className="mt-3 h-[2px] w-full bg-[var(--t-hair2)]"
              >
                <div className="h-full bg-[var(--t-accent-ink)]" style={{ width: `${pct}%` }} />
              </div>
            </div>
          ) : null}
        </section>

        <nav aria-label="Member area" className="mt-16 max-w-[820px]">
          <ul className="m-0 list-none p-0">
            {doors.map((d) => (
              <li key={d.href} className="border-0 border-t border-solid border-[var(--t-hair)] last:border-b">
                <a
                  href={d.href}
                  className="group flex items-center justify-between gap-6 py-6 text-[var(--t-text)] no-underline"
                >
                  <span className="min-w-0">
                    <span className="block font-serif text-[30px] leading-[1.1] max-sm:text-[26px]">{d.title}</span>
                    <span className="mt-2 block text-[14px] leading-[1.55] text-[var(--t-muted)]">{d.line}</span>
                  </span>
                  <span
                    aria-hidden
                    className="flex-none text-[20px] text-[var(--t-muted)] transition-transform duration-150 group-hover:translate-x-1 group-hover:text-[var(--t-accent-ink)]"
                  >
                    →
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <section aria-labelledby="next-call" className="mt-16 max-w-[820px]">
          <h2 id="next-call" className={sectionTitle}>
            Next group call
          </h2>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-0 border-t border-solid border-[var(--t-hair)] pt-6">
            {call ? (
              <div className="min-w-0">
                <p className="m-0 text-[16px] font-semibold break-words">{call.title}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[var(--t-muted)]">
                  <CallTime iso={call.startsAt.toISOString()} />
                  {call.mine === 'going' ? (
                    <StatusDot tone="good">You are joining</StatusDot>
                  ) : call.mine === 'not_going' ? (
                    <StatusDot tone="off">You cannot make it</StatusDot>
                  ) : (
                    <StatusDot tone="wait">Say if you are joining</StatusDot>
                  )}
                </div>
              </div>
            ) : (
              <p className="m-0 text-[15px] text-[var(--t-muted)]">No calls are planned right now.</p>
            )}
            <a href={call ? `/member/calls#call-${call.id}` : '/member/calls'} className={quietLink}>
              See the calls <span aria-hidden>→</span>
            </a>
          </div>
        </section>

        <section aria-labelledby="latest" className="mt-16 max-w-[820px]">
          <h2 id="latest" className={sectionTitle}>
            Your latest campaign
          </h2>
          {latest ? (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-0 border-t border-solid border-[var(--t-hair)] pt-6">
              <div className="min-w-0">
                <a
                  href={`/member/campaigns/${latest.id}`}
                  className="text-[16px] font-semibold break-words text-[var(--t-text)] no-underline hover:text-[var(--t-accent-ink)]"
                >
                  {latest.title}
                </a>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[var(--t-muted)]">
                  <StatusDot tone={requestStatus(latest.status).tone}>{requestStatus(latest.status).label}</StatusDot>
                  <span>
                    {latest.kind === 'large' ? 'Done-for-you application' : 'Your campaign'}, started{' '}
                    {day(latest.createdAt)}
                  </span>
                </div>
              </div>
              <a href={`/member/campaigns/${latest.id}`} className={quietLink}>
                Open <span aria-hidden>→</span>
              </a>
            </div>
          ) : (
            <div className="mt-6 border-0 border-t border-solid border-[var(--t-hair)] pt-6">
              <p className="m-0 text-[15px] text-[var(--t-muted)]">You have not started a campaign yet.</p>
              <a href="/member/campaigns/new" className={`${goldButton} mt-5`}>
                Start a campaign <span aria-hidden>→</span>
              </a>
            </div>
          )}
        </section>
      </div>
    </MemberFrame>
  )
}
