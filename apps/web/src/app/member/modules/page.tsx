import type { Metadata } from 'next'
import Link from 'next/link'
import { EmptyState } from '@mde/ui'
import { MemberFrame } from '@/member/frame'
import { getProgress, moduleProgress, MODULES, overallProgress } from '@/member/modules'
import { requireMember } from '@/server/member'
import { ModuleCover } from './covers'
import { lessonsDone, PrimaryLink, ProgressLine } from './ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: "Modules | Maison d'Élites" }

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
          <ol aria-label="Modules" className="m-0 grid list-none grid-cols-2 gap-x-6 gap-y-10 p-0 max-lg:grid-cols-1">
            {MODULES.map((m) => {
              const p = moduleProgress(m, done)
              return (
                <li key={m.slug} className="min-w-0">
                  <Link
                    href={`/member/modules/${m.slug}`}
                    className="group block text-[var(--t-text)] no-underline hover:text-[var(--t-text)]"
                  >
                    <div className="transition-transform duration-200 ease-calm group-hover:-translate-y-[2px]">
                      <ModuleCover order={m.order} title={m.title} />
                    </div>
                    <span className="mt-4 block px-1 text-[14.5px] leading-[1.55] text-[var(--t-muted)]">
                      {m.summary}
                    </span>
                    <span className="mt-3 block max-w-[320px] px-1">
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
