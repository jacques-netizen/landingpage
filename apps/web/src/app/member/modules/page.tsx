import type { Metadata } from 'next'
import Link from 'next/link'
import { EmptyState } from '@mde/ui'
import { MemberFrame } from '@/member/frame'
import { getProgress, moduleProgress, MODULES, overallProgress } from '@/member/modules'
import { requireMember } from '@/server/member'
import { lessonsDone, PrimaryLink, ProgressLine } from './ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: "Modules | Maison d'Élites" }

const two = (n: number) => String(n).padStart(2, '0')

// Every module in order, with the member's progress in each and overall (owner, 2026-12-06).
export default async function ModulesPage() {
  const { viewer } = await requireMember('/member/modules')
  const done = await getProgress(viewer.id)
  const overall = overallProgress(done)

  return (
    <MemberFrame active="modules">
      <div className="px-2 pt-2 pb-6 font-app text-[var(--t-text)] max-sm:px-1">
        <header className="mb-10 max-w-[680px] max-sm:mb-8">
          <h1 className="m-0 font-serif text-[56px] leading-[1.02] font-normal tracking-[-0.02em] max-sm:text-[40px]">
            Modules
          </h1>
          <p className="mt-4 mb-0 text-[16px] leading-[1.6] text-[var(--t-muted)]">
            Read the lessons in order. Each one teaches one thing and ends with a step you can take the same day.
          </p>
          {overall.total ? (
            <div className="mt-6 max-w-[420px]">
              <p className="m-0 mb-3 text-[14px] font-semibold">
                You have finished {overall.done} of {overall.total} lessons.
              </p>
              <ProgressLine done={overall.done} total={overall.total} />
            </div>
          ) : null}
        </header>

        {MODULES.length === 0 ? (
          <section className="rounded-[24px] border border-solid border-[var(--t-glass-line)] bg-[var(--t-glass-bg)]">
            <EmptyState
              tone="app"
              title="No modules are published right now."
              body="Your campaigns and coaching are in the member area."
              action={<PrimaryLink href="/member">Back to the member area</PrimaryLink>}
            />
          </section>
        ) : (
          <ol aria-label="Modules" className="m-0 list-none p-0">
            {MODULES.map((m) => {
              const p = moduleProgress(m, done)
              return (
                <li key={m.slug} className="border-0 border-t border-solid border-[var(--t-hair)]">
                  <Link
                    href={`/member/modules/${m.slug}`}
                    className="group grid grid-cols-[64px_minmax(0,1fr)_220px] items-start gap-6 py-7 text-[var(--t-text)] no-underline hover:text-[var(--t-text)] max-md:grid-cols-[48px_minmax(0,1fr)] max-md:gap-x-4 max-md:gap-y-4 max-sm:py-6"
                  >
                    <span className="pt-[2px] font-serif text-[28px] leading-none text-[var(--t-muted)] tabular-nums">
                      {two(m.order)}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-serif text-[30px] leading-[1.1] tracking-[-0.01em] group-hover:text-[var(--t-accent-ink)] max-sm:text-[25px]">
                        {m.title}
                      </span>
                      <span className="mt-2 block text-[14.5px] leading-[1.55] text-[var(--t-muted)]">{m.summary}</span>
                    </span>
                    <span className="block pt-2 max-md:col-start-2">
                      <span className="mb-2 block text-[13px] font-semibold text-[var(--t-muted)]">
                        {lessonsDone(p.done, p.total)}
                      </span>
                      <ProgressLine done={p.done} total={p.total} />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </MemberFrame>
  )
}
