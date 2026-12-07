import Link from 'next/link'
import type { ReactNode } from 'react'
import { getAnswerBlock } from '@/member/modules/catalog'
import type { Asset, Block, Inline, LessonContent, Quiz, Recall } from '@/member/modules/types'
import { blockKey, worksheetQuestions } from '@/member/modules/types'
import type { Answers } from '@/server/member-answers'
import { Checklist, QuizGroup, RecallList, Template, Worksheet } from './interactive'
import { Runs } from './runs'
import { ChartBlock, ChatBlock, DiagramBlock, ProfileBlock, ScriptBlock } from './visual'

// Shared pieces of the module screens: progress, lesson lists and the lesson reader's text. Built in
// the app screens' style (themed tokens from the mockups, serif titles, hairlines, no stat boxes).

export const KIND_LABEL: Record<Asset['kind'], string> = {
  template: 'Template',
  checklist: 'Checklist',
  worksheet: 'Worksheet',
  example: 'Example',
  action: 'Your action',
}

export const lessonsDone = (done: number, total: number) =>
  `${done} of ${total} ${total === 1 ? 'lesson' : 'lessons'} done`

/** A thin progress hairline. The words beside it carry the meaning, so it is hidden from readers. */
export function ProgressLine({ done, total, className = '' }: { done: number; total: number; className?: string }) {
  const pct = total ? Math.round((done * 100) / total) : 0
  return (
    <div aria-hidden className={`h-[2px] w-full overflow-hidden rounded-full bg-[var(--t-hair)] ${className}`}>
      <div className="h-full rounded-full bg-[var(--t-accent-ink)]" style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Done mark for a lesson row: a small tick, or an empty ring when not done. */
export function DoneMark({ done }: { done: boolean }) {
  return done ? (
    <span className="flex size-[18px] flex-none items-center justify-center text-[var(--t-accent-ink)]">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden fill="none">
        <path d="M3 8.5l3.2 3L13 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="sr-only">Done</span>
    </span>
  ) : (
    <span className="flex size-[18px] flex-none items-center justify-center">
      <span aria-hidden className="size-[12px] rounded-full border-[1.5px] border-solid border-[var(--t-hair2)]" />
      <span className="sr-only">Not done</span>
    </span>
  )
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-[44px] items-center gap-2 text-[13px] font-semibold text-[var(--t-muted)] no-underline hover:text-[var(--t-text)]"
    >
      <span aria-hidden>←</span> {children}
    </Link>
  )
}

/** The black (or cream, in dark) primary button as a link. */
export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-12 items-center gap-3 rounded-[14px] bg-[var(--t-btn)] px-[26px] text-[14px] font-bold whitespace-nowrap text-[var(--t-btn-text)] no-underline transition-transform duration-150 ease-calm hover:-translate-y-px hover:text-[var(--t-btn-text)] active:scale-[0.98]"
    >
      {children} <span aria-hidden>→</span>
    </Link>
  )
}

export { Runs }

function ListBlock({ ordered, start, items }: { ordered: boolean; start?: number; items: readonly Inline[] }) {
  const cls = 'my-5 pl-6 marker:text-[var(--t-muted)] [&>li]:mb-2 [&>li]:pl-1'
  return ordered ? (
    <ol start={start} className={`${cls} list-decimal`}>
      {items.map((it, i) => (
        <li key={i}>
          <Runs runs={it} />
        </li>
      ))}
    </ol>
  ) : (
    <ul className={`${cls} list-disc`}>
      {items.map((it, i) => (
        <li key={i}>
          <Runs runs={it} />
        </li>
      ))}
    </ul>
  )
}

function AssetPanel({ asset, index }: { asset: Asset; index: number }) {
  const action = asset.kind === 'action'
  const headingId = `${action ? 'action' : 'asset'}-${index}`
  return (
    <section
      aria-labelledby={headingId}
      data-asset={asset.kind}
      className={
        action
          ? 'lesson-asset mt-6 rounded-[24px] border border-solid border-[var(--t-accent-ink)] bg-[var(--t-glass-bg)] px-7 pt-6 pb-7 max-sm:px-5'
          : 'lesson-asset my-9 rounded-[20px] border border-solid border-[var(--t-hair2)] bg-[var(--t-glass-bg)] px-6 pt-5 pb-6 max-sm:px-4'
      }
    >
      <header className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        {action ? (
          <span id={headingId} className="text-[12px] font-semibold text-[var(--t-muted)]">
            {KIND_LABEL.action}
          </span>
        ) : (
          <>
            <h3 id={headingId} className="m-0 font-serif text-[23px] leading-[1.15] font-normal tracking-[-0.01em]">
              {asset.title}
            </h3>
            <span className="text-[12px] font-semibold text-[var(--t-muted)]">{KIND_LABEL[asset.kind]}</span>
          </>
        )}
      </header>
      <div className="whitespace-pre-line">
        {asset.body.map((b, i) =>
          b.type === 'paragraph' ? (
            <p key={i} className="my-3">
              <Runs runs={b.text} />
            </p>
          ) : (
            <ListBlock key={i} ordered={b.ordered} start={b.start} items={b.items} />
          ),
        )}
      </div>
    </section>
  )
}

/** A recall block: the member's saved answers from an earlier worksheet, or the empty text and a link. */
function RecallPanel({ block, answers, index }: { block: Recall; answers: Answers; index: number }) {
  const source = getAnswerBlock(block.from)
  const saved = answers[block.from] ?? {}
  const questions = source ? worksheetQuestions(source.asset) : []
  const picked = block.questions ? block.questions.flatMap((q) => (questions[q] ? [questions[q]] : [])) : questions
  const rows = picked.flatMap((q) => {
    const answer = saved[q.field]?.trim()
    return answer ? [{ n: Number(q.field) + 1, question: q.text, answer }] : []
  })
  const href = source
    ? `/member/modules/${source.module.slug}/${source.lesson.slug}#step-${source.step + 1}`
    : '/member/modules'
  const id = `recall-${index}`
  return (
    <section
      aria-labelledby={id}
      data-asset="recall"
      className="lesson-asset my-9 border-0 border-l-2 border-solid border-[var(--t-accent-ink)] pl-5 max-sm:pl-4"
    >
      <header className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id={id} className="m-0 font-serif text-[23px] leading-[1.15] font-normal tracking-[-0.01em]">
          {block.title}
        </h3>
        <span className="text-[12px] font-semibold text-[var(--t-muted)]">Your answers</span>
      </header>
      {rows.length ? (
        <>
          <RecallList rows={rows} collapse={questions.length > 6} />
          <Link
            href={href}
            className="no-print mt-2 inline-flex min-h-[40px] items-center text-[13px] font-semibold text-[var(--t-text)]"
          >
            Change them in {source?.lesson.title ?? 'the lesson'}
          </Link>
        </>
      ) : (
        <>
          <p className="my-2 text-[15.5px] leading-[1.6] text-[var(--t-muted)]">{block.empty}</p>
          <Link
            href={href}
            className="inline-flex min-h-[44px] items-center gap-2 text-[14px] font-semibold text-[var(--t-text)]"
          >
            Open {source?.lesson.title ?? 'the lesson'} <span aria-hidden>→</span>
          </Link>
        </>
      )}
    </section>
  )
}

function TableBlock({ head, rows }: { head: readonly Inline[]; rows: readonly (readonly Inline[])[] }) {
  return (
    <div className="my-7 w-full overflow-x-auto">
      <table className="w-full border-collapse text-left text-[14.5px] leading-[1.5] [overflow-wrap:break-word]">
        <thead>
          <tr>
            {head.map((c, j) => (
              <th
                key={j}
                scope="col"
                className="border-0 border-b border-solid border-[var(--t-hair2)] py-3 pr-5 align-bottom text-[13px] font-semibold text-[var(--t-muted)] last:pr-0"
              >
                <Runs runs={c} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((c, j) => (
                <td
                  key={j}
                  className="border-0 border-b border-solid border-[var(--t-hair)] py-3 pr-5 align-top last:pr-0"
                >
                  <Runs runs={c} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Some of a lesson's blocks (one step's, by index), in order. Quiz blocks in a row are drawn together as
 * one quick check. `answers` holds the member's saved answers for this lesson and the worksheets it recalls.
 */
export function StepBlocks({
  lesson,
  indexes,
  answers,
}: {
  lesson: LessonContent
  indexes: readonly number[]
  answers: Answers
}) {
  const out: ReactNode[] = []
  for (let k = 0; k < indexes.length; k++) {
    const i = indexes[k]!
    const b: Block = lesson.blocks[i]!
    switch (b.type) {
      case 'paragraph':
        out.push(
          <p key={i} className="my-5">
            <Runs runs={b.text} />
          </p>,
        )
        break
      case 'heading':
        out.push(
          b.level === 2 ? (
            <h2 key={i} className="mt-12 mb-4 font-serif text-[31px] leading-[1.12] font-normal tracking-[-0.01em]">
              <Runs runs={b.text} />
            </h2>
          ) : (
            <h3 key={i} className="mt-8 mb-3 text-[17px] leading-[1.35] font-bold">
              <Runs runs={b.text} />
            </h3>
          ),
        )
        break
      case 'list':
        out.push(<ListBlock key={i} ordered={b.ordered} start={b.start} items={b.items} />)
        break
      case 'table':
        out.push(<TableBlock key={i} head={b.head} rows={b.rows} />)
        break
      case 'asset': {
        const key = b.slug ? blockKey(lesson.key, b.slug) : ''
        const initial = answers[key] ?? {}
        if (b.kind === 'worksheet') out.push(<Worksheet key={i} asset={b} blockKey={key} initial={initial} />)
        else if (b.kind === 'template') out.push(<Template key={i} asset={b} blockKey={key} initial={initial} />)
        else if (b.kind === 'checklist')
          out.push(
            <Checklist key={i} asset={b} blockKey={key} initial={initial} lessonKey={lesson.key} blockIndex={i} />,
          )
        else out.push(<AssetPanel key={i} asset={b} index={i} />)
        break
      }
      case 'quiz': {
        const group: Quiz[] = [b]
        while (k + 1 < indexes.length && lesson.blocks[indexes[k + 1]!]!.type === 'quiz')
          group.push(lesson.blocks[indexes[++k]!] as Quiz)
        out.push(<QuizGroup key={i} title={b.title} quizzes={group} />)
        break
      }
      case 'recall':
        out.push(<RecallPanel key={i} block={b} answers={answers} index={i} />)
        break
      case 'diagram':
        out.push(<DiagramBlock key={i} block={b} />)
        break
      case 'chat':
        out.push(<ChatBlock key={i} block={b} />)
        break
      case 'profile':
        out.push(<ProfileBlock key={i} block={b} />)
        break
      case 'script':
        out.push(<ScriptBlock key={i} block={b} />)
        break
      case 'chart':
        out.push(<ChartBlock key={i} block={b} />)
        break
    }
  }
  return <div className="text-[16.5px] leading-[1.7] [overflow-wrap:anywhere]">{out}</div>
}

/** The lessons of a module as hairline rows with done marks; the current lesson is marked. */
export function LessonList({
  moduleSlug,
  lessons,
  done,
  current,
  compact = false,
}: {
  moduleSlug: string
  lessons: readonly LessonContent[]
  done: ReadonlySet<string>
  current?: string
  compact?: boolean
}) {
  return (
    <ol className="m-0 list-none p-0">
      {lessons.map((l, i) => {
        const here = l.key === current
        return (
          <li key={l.key} className="border-0 border-t border-solid border-[var(--t-hair)] first:border-t-0">
            <Link
              href={`/member/modules/${moduleSlug}/${l.slug}`}
              aria-current={here ? 'page' : undefined}
              className={`flex items-start gap-3 no-underline hover:text-[var(--t-text)] ${compact ? 'min-h-[44px] py-[10px]' : 'gap-4 py-5'}`}
              style={{ color: here ? 'var(--t-accent-ink)' : 'var(--t-text)' }}
            >
              <span className={compact ? 'pt-[2px]' : 'pt-[5px]'}>
                <DoneMark done={done.has(l.key)} />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={
                    compact
                      ? 'block text-[13.5px] leading-[1.4] font-semibold'
                      : 'block font-serif text-[23px] leading-[1.2] tracking-[-0.01em]'
                  }
                >
                  {compact ? null : (
                    <span className="mr-3 font-serif text-[var(--t-muted)] tabular-nums">{i + 1}.</span>
                  )}
                  {l.title}
                </span>
                {!compact && l.summary ? (
                  <span className="mt-1 block text-[14px] leading-[1.55] text-[var(--t-muted)]">{l.summary}</span>
                ) : null}
              </span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

/** Print: only the lesson, black on white, without the frame, menus or buttons. */
export const PRINT_CSS = `@media print {
  @page { margin: 18mm 16mm; }
  html, body { background: #fff !important; }
  body * { visibility: hidden !important; }
  #lesson-print, #lesson-print * { visibility: visible !important; }
  #lesson-print { position: absolute; inset: 0 auto auto 0; width: 100%; max-width: none !important; margin: 0 !important; padding: 0 !important;
    --t-text: #111; --t-muted: #444; --t-hair: #ccc; --t-hair2: #999; --t-accent-ink: #111; --t-glass-bg: #fff; color: #111 !important; }
  #lesson-print .no-print { display: none !important; }
  #lesson-print .lesson-asset, #lesson-print .lesson-visual { break-inside: avoid; background: #fff !important; }
  #lesson-print .lesson-step { break-before: auto; }
  #lesson-print textarea, #lesson-print input { border-color: #999 !important; color: #111 !important; }
  #lesson-print a { text-decoration: none; }
  #lesson-print h1, #lesson-print h2, #lesson-print h3 { break-after: avoid; }
}`
