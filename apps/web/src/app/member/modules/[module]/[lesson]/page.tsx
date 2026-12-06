import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { MemberFrame } from '@/member/frame'
import { getLesson, getProgress, moduleProgress, nextLesson, prevLesson } from '@/member/modules'
import { requireMember } from '@/server/member'
import { MarkDone } from '../../client'
import { BackLink, LessonBody, LessonList, lessonsDone, PRINT_CSS, ProgressLine, Runs } from '../../ui'

export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ module: string; lesson: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { module, lesson } = await params
  const found = getLesson(module, lesson)
  return { title: `${found?.lesson.title ?? 'Lesson'} | Maison d'Élites` }
}

function Neighbour({
  dir,
  to,
  currentModule,
}: {
  dir: 'Previous' | 'Next'
  to: ReturnType<typeof nextLesson>
  currentModule: string
}) {
  if (!to) return <span />
  return (
    <Link
      href={`/member/modules/${to.module.slug}/${to.lesson.slug}`}
      rel={dir === 'Next' ? 'next' : 'prev'}
      className={`group block min-w-0 py-2 text-[var(--t-text)] no-underline hover:text-[var(--t-text)] ${dir === 'Next' ? 'text-right' : ''}`}
    >
      <span className="block text-[13px] font-semibold text-[var(--t-muted)]">
        {dir === 'Previous' ? '← Previous' : 'Next →'}
        {to.module.slug !== currentModule ? `, ${to.module.title}` : ''}
      </span>
      <span className="mt-1 block font-serif text-[22px] leading-[1.2] group-hover:text-[var(--t-accent-ink)]">
        {to.lesson.title}
      </span>
    </Link>
  )
}

// The lesson reader: a comfortable measure, the lesson's assets as calm panels, the action block to
// close, then Mark as done and the way on. Prints cleanly (lesson only).
export default async function LessonPage({ params }: Params) {
  const { module: moduleSlug, lesson: lessonSlug } = await params
  const { viewer } = await requireMember(
    `/member/modules/${encodeURIComponent(moduleSlug)}/${encodeURIComponent(lessonSlug)}`,
  )
  const found = getLesson(moduleSlug, lessonSlug)
  if (!found) notFound()
  const { module: m, lesson } = found
  const done = await getProgress(viewer.id)
  const p = moduleProgress(m, done)
  const position = m.lessons.findIndex((l) => l.key === lesson.key) + 1
  const prev = prevLesson(lesson.key)
  const next = nextLesson(lesson.key)

  const sideList = (
    <>
      <p className="m-0 mb-1 text-[13px] font-semibold">{m.title}</p>
      <p className="m-0 mb-3 text-[12.5px] text-[var(--t-muted)]">{lessonsDone(p.done, p.total)}</p>
      <ProgressLine done={p.done} total={p.total} className="mb-3" />
      <LessonList moduleSlug={m.slug} lessons={m.lessons} done={done} current={lesson.key} compact />
    </>
  )

  return (
    <MemberFrame active="modules">
      <style>{PRINT_CSS}</style>
      <div className="flex gap-12 px-2 pt-1 pb-6 font-app text-[var(--t-text)] max-lg:block max-sm:px-1">
        <article id="lesson-print" className="min-w-0 max-w-[68ch] flex-1" aria-labelledby="lesson-title">
          <nav aria-label="Breadcrumb" className="no-print flex flex-wrap items-center justify-between gap-x-4">
            <BackLink href={`/member/modules/${m.slug}`}>{m.title}</BackLink>
            <span className="text-[13px] font-semibold text-[var(--t-muted)] max-lg:hidden">
              Lesson {position} of {m.lessons.length}
            </span>
          </nav>

          <details className="no-print group mt-3 rounded-[18px] border border-solid border-[var(--t-hair)] bg-[var(--t-glass-bg)] lg:hidden">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 px-4 text-[14px] font-semibold [&::-webkit-details-marker]:hidden">
              <span>Lessons</span>
              <span className="text-[12.5px] font-semibold text-[var(--t-muted)]">
                {position} of {m.lessons.length}
                <span aria-hidden className="ml-2 inline-block transition-transform group-open:rotate-180">
                  ▾
                </span>
              </span>
            </summary>
            <div className="border-0 border-t border-solid border-[var(--t-hair)] px-4 pt-3 pb-2">{sideList}</div>
          </details>

          <header className="mt-8 mb-8">
            <h1
              id="lesson-title"
              className="m-0 font-serif text-[50px] leading-[1.04] font-normal tracking-[-0.02em] max-sm:text-[36px]"
            >
              {lesson.title}
            </h1>
            {lesson.lead.length ? (
              <p className="mt-5 mb-0 font-serif text-[23px] leading-[1.4] text-[var(--t-muted)] italic max-sm:text-[20px]">
                <Runs runs={lesson.lead} />
              </p>
            ) : null}
          </header>

          <LessonBody lesson={lesson} />

          <div className="no-print mt-10 border-0 border-t border-solid border-[var(--t-hair)] pt-8">
            <MarkDone lessonKey={lesson.key} done={done.has(lesson.key)} />
          </div>

          <nav
            aria-label="More lessons"
            className="no-print mt-10 grid grid-cols-2 gap-6 border-0 border-t border-solid border-[var(--t-hair)] pt-6 max-sm:grid-cols-1 max-sm:gap-2"
          >
            <Neighbour dir="Previous" to={prev} currentModule={m.slug} />
            <Neighbour dir="Next" to={next} currentModule={m.slug} />
          </nav>
          {!next ? (
            <p className="no-print mt-4 mb-0 text-[14px] text-[var(--t-muted)]">
              This is the last lesson.{' '}
              <Link href="/member/modules" className="font-semibold text-[var(--t-text)]">
                See all modules
              </Link>
            </p>
          ) : null}
        </article>

        <aside aria-label="Lessons in this module" className="no-print w-[260px] flex-none max-lg:hidden">
          <div className="sticky top-6 pt-[52px]">{sideList}</div>
        </aside>
      </div>
    </MemberFrame>
  )
}
