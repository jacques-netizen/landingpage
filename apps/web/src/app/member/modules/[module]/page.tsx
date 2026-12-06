import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { MemberFrame } from '@/member/frame'
import { getModule, getProgress, moduleProgress, resumeLesson } from '@/member/modules'
import { requireMember } from '@/server/member'
import { BackLink, LessonList, lessonsDone, PrimaryLink, ProgressLine } from '../ui'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }): Promise<Metadata> {
  const m = getModule((await params).module)
  return { title: `${m?.title ?? 'Module'} | Maison d'Élites` }
}

// One module: its lessons with done marks, and a button to start or carry on.
export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params
  const { viewer } = await requireMember(`/member/modules/${encodeURIComponent(slug)}`)
  const m = getModule(slug)
  if (!m) notFound()
  const done = await getProgress(viewer.id)
  const p = moduleProgress(m, done)
  const next = resumeLesson(m, done)
  const label = p.done === 0 ? 'Start' : p.done === p.total ? 'Read from the start' : 'Continue'

  return (
    <MemberFrame active="modules">
      <div className="px-2 pt-1 pb-6 font-app text-[var(--t-text)] max-sm:px-1">
        <BackLink href="/member/modules">All modules</BackLink>
        <header className="mt-4 mb-10 max-w-[680px] max-sm:mb-8">
          <h1 className="m-0 font-serif text-[56px] leading-[1.02] font-normal tracking-[-0.02em] max-sm:text-[40px]">
            {m.title}
          </h1>
          <p className="mt-4 mb-0 text-[16px] leading-[1.6] text-[var(--t-muted)]">{m.summary}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-5">
            {next ? (
              <PrimaryLink href={`/member/modules/${m.slug}/${p.done === p.total ? m.lessons[0]!.slug : next.slug}`}>
                {label}
              </PrimaryLink>
            ) : null}
            <div className="w-[220px]">
              <p className="m-0 mb-2 text-[13px] font-semibold text-[var(--t-muted)]">{lessonsDone(p.done, p.total)}</p>
              <ProgressLine done={p.done} total={p.total} />
            </div>
          </div>
        </header>

        <section aria-labelledby="lessons-title" className="max-w-[760px]">
          <h2 id="lessons-title" className="m-0 mb-2 text-[13px] font-semibold text-[var(--t-muted)]">
            {m.lessons.length} {m.lessons.length === 1 ? 'lesson' : 'lessons'}
          </h2>
          <div className="border-0 border-t border-solid border-[var(--t-hair)]">
            <LessonList moduleSlug={m.slug} lessons={m.lessons} done={done} />
          </div>
        </section>
      </div>
    </MemberFrame>
  )
}
