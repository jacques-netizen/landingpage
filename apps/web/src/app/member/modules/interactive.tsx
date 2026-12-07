'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { Asset, Inline, List, Quiz } from '@/member/modules/types'
import { assetPlainText, checklistItems, runsText, worksheetQuestions } from '@/member/modules/types'
import { saveMemberAnswer } from './answer-actions'
import { CopyButton } from './client'
import { Runs } from './runs'

// The lesson reader's hands-on blocks (CONTENT-V2.md, owner 2026-12-07): worksheets and template blanks
// that autosave to the member's account, checklists whose ticks are saved there too, quick-check quizzes
// (nothing stored) and the "show all" list of a recall block.

type Status = { state: 'idle' | 'saving' | 'saved' | 'error'; error?: string }

/**
 * A block's saved fields. Each change saves after a pause in typing, and at once on blur; saves for one
 * field run one after another so the last word always wins. On failure the text stays and Retry resends.
 */
function useAnswers(blockKey: string, initial: Record<string, string>) {
  const [values, setValues] = useState<Record<string, string>>(initial)
  const [status, setStatus] = useState<Status>({ state: 'idle' })
  const latest = useRef(values)
  const saved = useRef<Record<string, string>>({ ...initial })
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  const chains = useRef<Record<string, Promise<void>>>({})
  const inflight = useRef(0)

  const send = useCallback(
    (field: string) => {
      clearTimeout(timers.current[field])
      delete timers.current[field]
      chains.current[field] = (chains.current[field] ?? Promise.resolve()).then(async () => {
        const value = latest.current[field] ?? ''
        if (saved.current[field] === value || (!saved.current[field] && !value)) return
        inflight.current++
        setStatus({ state: 'saving' })
        let res: Awaited<ReturnType<typeof saveMemberAnswer>>
        try {
          res = await saveMemberAnswer({ key: blockKey, field, value })
        } catch {
          res = { ok: false, error: 'Could not save. Check your connection; your text is still here.' }
        }
        inflight.current--
        if (res.ok) {
          saved.current[field] = value
          if (!inflight.current) setStatus((s) => (s.state === 'error' ? s : { state: 'saved' }))
        } else setStatus({ state: 'error', error: res.error })
      })
      return chains.current[field]
    },
    [blockKey],
  )

  const set = useCallback(
    (field: string, value: string, delay = 1200) => {
      latest.current = { ...latest.current, [field]: value }
      setValues(latest.current)
      setStatus((s) => (s.state === 'error' ? s : s.state === 'saved' ? { state: 'idle' } : s))
      clearTimeout(timers.current[field])
      if (delay === 0) void send(field)
      else timers.current[field] = setTimeout(() => void send(field), delay)
    },
    [send],
  )

  const flush = useCallback((field: string) => void send(field), [send])

  const retry = useCallback(() => {
    setStatus({ state: 'idle' })
    for (const field of Object.keys(latest.current)) void send(field)
  }, [send])

  // Leaving the page or hiding the tab sends anything still waiting.
  useEffect(() => {
    const now = () => {
      for (const field of Object.keys(timers.current)) void send(field)
    }
    const hidden = () => document.visibilityState === 'hidden' && now()
    window.addEventListener('pagehide', now)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('pagehide', now)
      document.removeEventListener('visibilitychange', hidden)
      now()
    }
  }, [send])

  return { values, set, flush, status, retry, latest }
}

function SaveStatus({ status, retry }: { status: Status; retry: () => void }) {
  return (
    <span
      aria-live="polite"
      className="no-print inline-flex min-h-[20px] items-center gap-3 text-[12.5px] font-semibold"
    >
      {status.state === 'saving' ? (
        <span className="text-[var(--t-muted)]">Saving</span>
      ) : status.state === 'saved' ? (
        <span className="inline-flex items-center gap-1 text-[var(--t-muted)]">
          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden fill="none">
            <path d="M3 8.5l3.2 3L13 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          Saved
        </span>
      ) : status.state === 'error' ? (
        <span role="alert" className="inline-flex flex-wrap items-center gap-x-3 text-[#E5675C]">
          {status.error}
          <button
            type="button"
            onClick={retry}
            className="cursor-pointer border-0 bg-transparent p-0 font-app text-[12.5px] font-semibold text-[var(--t-text)] underline underline-offset-[3px]"
          >
            Try again
          </button>
        </span>
      ) : null}
    </span>
  )
}

/** Grows a text box with what is typed, so long answers never hide behind a scroll bar. */
function autoSize(el: HTMLTextAreaElement | null) {
  // A hidden step has no size yet; its boxes keep their minimum height until shown and typed in.
  if (!el || !el.offsetParent) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight + 2}px`
}

const panel =
  'lesson-asset my-9 rounded-[20px] border border-solid border-[var(--t-hair2)] bg-[var(--t-glass-bg)] px-6 pt-5 pb-6 max-sm:px-4'

function PanelHead({
  id,
  title,
  kind,
  children,
}: {
  id: string
  title: string
  kind: string
  children?: React.ReactNode
}) {
  return (
    <header className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <h3 id={id} className="m-0 font-serif text-[23px] leading-[1.15] font-normal tracking-[-0.01em]">
        {title}
      </h3>
      <div className="flex items-center gap-3">
        <span className="text-[12px] font-semibold text-[var(--t-muted)]">{kind}</span>
        {children}
      </div>
    </header>
  )
}

/** Worksheet: a text box under every question; answers save to the member's account. */
export function Worksheet({
  asset,
  blockKey,
  initial,
}: {
  asset: Asset
  blockKey: string
  initial: Record<string, string>
}) {
  const id = useId()
  const { values, set, flush, status, retry } = useAnswers(blockKey, initial)
  const questions = worksheetQuestions(asset)
  const refs = useRef<(HTMLTextAreaElement | null)[]>([])
  // Size boxes with saved answers when their step is shown (the stepper shows steps without a re-render).
  useEffect(() => {
    const first = refs.current.find(Boolean)
    const section = first?.closest('.lesson-step')
    if (!section) return refs.current.forEach(autoSize)
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) refs.current.forEach(autoSize)
    })
    io.observe(section)
    return () => io.disconnect()
  }, [])
  const copyText = [
    asset.title,
    ...questions.map((q, i) => `${i + 1}. ${runsText(q.text)}\n${values[q.field]?.trim() || '(not answered yet)'}`),
  ].join('\n\n')
  const intro = asset.body.filter((b) => b.type === 'paragraph' || !questions.length)
  const answered = questions.filter((q) => values[q.field]?.trim()).length
  return (
    <section aria-labelledby={id} data-asset="worksheet" className={panel}>
      <PanelHead id={id} title={asset.title} kind="Worksheet">
        <CopyButton text={copyText} label={`Copy my answers to ${asset.title}`} idle="Copy my answers" />
      </PanelHead>
      {intro.map((b, i) =>
        b.type === 'paragraph' ? (
          <p key={i} className="my-3 whitespace-pre-line">
            <Runs runs={b.text} />
          </p>
        ) : null,
      )}
      <ol className="m-0 list-none p-0">
        {questions.map((q, i) => {
          const fid = `${id}-q${i}`
          return (
            <li key={q.field} className="mt-5 first:mt-3">
              <label htmlFor={fid} className="flex gap-2 text-[15.5px] leading-[1.5] font-semibold">
                <span className="flex-none text-[var(--t-muted)] tabular-nums">{i + 1}.</span>
                <span>
                  <Runs runs={q.text} />
                </span>
              </label>
              <textarea
                id={fid}
                ref={(el) => {
                  refs.current[i] = el
                }}
                rows={2}
                maxLength={4000}
                value={values[q.field] ?? ''}
                onChange={(e) => {
                  set(q.field, e.target.value)
                  autoSize(e.target)
                }}
                onBlur={() => flush(q.field)}
                placeholder="Your answer"
                className="mt-2 box-border block min-h-[76px] w-full resize-none scroll-mb-28 rounded-input border border-solid border-[var(--t-hair2)] bg-transparent px-[14px] py-[10px] font-app text-[16px] leading-[1.5] text-[var(--t-text)] placeholder:text-[var(--t-muted)] focus:border-[var(--t-accent-ink)] focus:outline-none"
              />
            </li>
          )
        })}
      </ol>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className="text-[12.5px] text-[var(--t-muted)]">
          {answered} of {questions.length} answered
        </span>
        <SaveStatus status={status} retry={retry} />
      </div>
    </section>
  )
}

/** Template: each [blank] is a small field; Copy copies the text with the member's words in it. */
export function Template({
  asset,
  blockKey,
  initial,
}: {
  asset: Asset
  blockKey: string
  initial: Record<string, string>
}) {
  const id = useId()
  const { values, set, flush, status, retry } = useAnswers(blockKey, initial)
  const blank = (r: { text: string; blank: number }) => {
    const field = String(r.blank)
    const v = values[field] ?? ''
    return (
      <input
        type="text"
        aria-label={r.text}
        placeholder={r.text}
        value={v}
        maxLength={4000}
        size={Math.max(6, Math.min(40, (v || r.text).length + 1))}
        onChange={(e) => set(field, e.target.value)}
        onBlur={() => flush(field)}
        className="mx-[2px] box-border inline-block max-w-full scroll-mb-28 rounded-[8px] border-0 border-b-[1.5px] border-solid border-[var(--t-accent-ink)] bg-[var(--t-soft)] px-[6px] py-[1px] align-baseline font-app text-[16px] leading-[1.5] text-[var(--t-text)] placeholder:text-[var(--t-muted)] focus:bg-transparent focus:outline-2 focus:outline-offset-1 focus:outline-[var(--t-accent-ink)]"
      />
    )
  }
  const list = (b: List, i: number) => {
    const items = b.items.map((it, j) => (
      <li key={j}>
        <Runs runs={it} blank={blank} />
      </li>
    ))
    const cls = 'my-4 pl-6 marker:text-[var(--t-muted)] [&>li]:mb-2 [&>li]:pl-1'
    return b.ordered ? (
      <ol key={i} start={b.start} className={`${cls} list-decimal`}>
        {items}
      </ol>
    ) : (
      <ul key={i} className={`${cls} list-disc`}>
        {items}
      </ul>
    )
  }
  return (
    <section aria-labelledby={id} data-asset="template" className={panel}>
      <PanelHead id={id} title={asset.title} kind="Template">
        <CopyButton text={assetPlainText(asset, values)} label={`Copy ${asset.title}`} />
      </PanelHead>
      <div className="leading-[1.9] whitespace-pre-line">
        {asset.body.map((b, i) =>
          b.type === 'paragraph' ? (
            <p key={i} className="my-3">
              <Runs runs={b.text} blank={blank} />
            </p>
          ) : (
            list(b, i)
          ),
        )}
      </div>
      {asset.fields ? (
        <div className="mt-2 flex justify-end">
          <SaveStatus status={status} retry={retry} />
        </div>
      ) : null}
    </section>
  )
}

/** Old ticks from before they were saved to the account: localStorage, per list of the checklist. */
const legacyKey = (lessonKey: string, blockIndex: number, bodyIndex: number) =>
  `mde:checklist:${lessonKey}:${blockIndex}:${bodyIndex}`

/** Checklist: ticks save to the member's account. Ticks once kept in this browser move over on first load. */
export function Checklist({
  asset,
  blockKey,
  initial,
  lessonKey,
  blockIndex,
}: {
  asset: Asset
  blockKey: string
  initial: Record<string, string>
  lessonKey: string
  blockIndex: number
}) {
  const id = useId()
  const { values, set, status, retry } = useAnswers(blockKey, initial)
  const items = checklistItems(asset)

  // Move ticks from localStorage (the first version kept them there) to the account, once.
  useEffect(() => {
    let offset = 0
    asset.body.forEach((b, bodyIndex) => {
      if (b.type !== 'list' || b.ordered) return
      const key = legacyKey(lessonKey, blockIndex, bodyIndex)
      const start = offset
      offset += b.items.length
      try {
        const raw = window.localStorage.getItem(key)
        if (raw === null) return
        const v: unknown = JSON.parse(raw)
        if (Array.isArray(v))
          for (const n of v)
            if (Number.isInteger(n) && n >= 0 && n < b.items.length && !initial[String(start + n)])
              set(String(start + n), '1', 0)
        window.localStorage.removeItem(key)
      } catch {
        // Storage blocked or unreadable: nothing to move.
      }
    })
  }, [])

  // Lists and paragraphs in their written order; bullets become ticks.
  let offset = 0
  return (
    <section aria-labelledby={id} data-asset="checklist" className={panel}>
      <PanelHead id={id} title={asset.title} kind="Checklist">
        <CopyButton text={assetPlainText(asset)} label={`Copy ${asset.title}`} />
      </PanelHead>
      {asset.body.map((b, i) => {
        if (b.type === 'paragraph')
          return (
            <p key={i} className="my-3 whitespace-pre-line">
              <Runs runs={b.text} />
            </p>
          )
        if (b.ordered)
          return (
            <ol key={i} start={b.start} className="my-4 list-decimal pl-6 [&>li]:mb-2">
              {b.items.map((it, j) => (
                <li key={j}>
                  <Runs runs={it} />
                </li>
              ))}
            </ol>
          )
        const start = offset
        offset += b.items.length
        return (
          <ul key={i} className="my-3 list-none p-0">
            {b.items.map((item, j) => {
              const field = String(start + j)
              const on = values[field] === '1'
              const fid = `${id}-${field}`
              return (
                <li key={j} className="border-0 border-t border-solid border-[var(--t-hair)] first:border-t-0">
                  <label htmlFor={fid} className="flex min-h-[44px] cursor-pointer items-start gap-3 py-[10px]">
                    <input
                      id={fid}
                      type="checkbox"
                      checked={on}
                      onChange={() => set(field, on ? '' : '1', 0)}
                      className="mt-[5px] size-[17px] flex-none cursor-pointer accent-[var(--t-accent-ink)]"
                    />
                    <span className={on ? 'text-[var(--t-muted)] line-through decoration-[var(--t-hair2)]' : ''}>
                      <Runs runs={item} />
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        )
      })}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className="text-[12.5px] text-[var(--t-muted)]">
          {items.filter((it) => values[it.field] === '1').length} of {items.length} done
        </span>
        <SaveStatus status={status} retry={retry} />
      </div>
    </section>
  )
}

function QuizOne({ quiz }: { quiz: Quiz }) {
  const id = useId()
  const [picked, setPicked] = useState<number | null>(null)
  const right = picked === quiz.answer
  return (
    <fieldset className="m-0 mt-6 min-w-0 border-0 p-0 first:mt-0">
      <legend className="mb-3 p-0 text-[16.5px] leading-[1.5] font-semibold">{quiz.question}</legend>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {quiz.options.map((o, i) => {
          const chosen = picked === i
          const isAnswer = picked !== null && i === quiz.answer
          return (
            <li key={i}>
              <button
                type="button"
                disabled={picked !== null}
                aria-pressed={chosen}
                aria-describedby={picked !== null ? `${id}-why` : undefined}
                onClick={() => setPicked(i)}
                className={`box-border flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-[14px] border border-solid bg-transparent px-4 py-[10px] text-left font-app text-[15px] leading-[1.45] text-[var(--t-text)] transition-colors duration-150 enabled:hover:bg-[var(--t-soft)] disabled:cursor-default ${
                  isAnswer
                    ? 'border-[var(--t-accent-ink)] border-[1.5px]'
                    : chosen
                      ? 'border-[#E5675C]'
                      : 'border-[var(--t-hair2)]'
                } ${picked !== null && !chosen && !isAnswer ? 'opacity-60' : ''}`}
              >
                <span aria-hidden className="flex size-[18px] flex-none items-center justify-center">
                  {isAnswer ? (
                    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" className="text-[var(--t-accent-ink)]">
                      <path d="M3 8.5l3.2 3L13 4.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                    </svg>
                  ) : chosen ? (
                    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" className="text-[#E5675C]">
                      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                    </svg>
                  ) : (
                    <span className="block size-[12px] rounded-full border-[1.5px] border-solid border-[var(--t-hair2)]" />
                  )}
                </span>
                <span className="min-w-0">{o}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div aria-live="polite">
        {picked !== null ? (
          <div id={`${id}-why`} className="mt-3">
            <p className="m-0 text-[15px] leading-[1.55]">
              <span className="font-bold" style={{ color: right ? 'var(--t-accent-ink)' : '#E5675C' }}>
                {right ? 'Right. ' : 'Not quite. '}
              </span>
              {quiz.why}
            </p>
            <button
              type="button"
              onClick={() => setPicked(null)}
              className="no-print mt-2 inline-flex min-h-[40px] cursor-pointer items-center border-0 bg-transparent p-0 font-app text-[13px] font-semibold text-[var(--t-text)] underline underline-offset-[3px]"
            >
              Try again
            </button>
          </div>
        ) : null}
      </div>
    </fieldset>
  )
}

/** One or more quiz blocks in a row, shown together as one quick check. Nothing is stored. */
export function QuizGroup({ title, quizzes }: { title: string; quizzes: readonly Quiz[] }) {
  const id = useId()
  return (
    <section aria-labelledby={id} data-asset="quiz" className={panel}>
      <PanelHead id={id} title={title} kind={quizzes.length === 1 ? 'One question' : `${quizzes.length} questions`} />
      {quizzes.map((q, i) => (
        <QuizOne key={i} quiz={q} />
      ))}
    </section>
  )
}

/** A recall block's answers. From a long worksheet (over six questions) the first four show, with Show all. */
export function RecallList({
  rows,
  collapse,
}: {
  rows: readonly { n: number; question: Inline; answer: string }[]
  collapse: boolean
}) {
  const [all, setAll] = useState(false)
  const long = collapse && rows.length > 4
  return (
    <>
      <dl className="m-0">
        {rows.map((r, i) => (
          <div
            key={r.n}
            className={`border-0 border-t border-solid border-[var(--t-hair)] py-3 first:border-t-0 first:pt-1 ${long && !all && i >= 4 ? 'hidden print:block' : ''}`}
          >
            <dt className="text-[13.5px] leading-[1.45] font-semibold text-[var(--t-muted)]">
              {r.n}. <Runs runs={r.question} />
            </dt>
            <dd className="m-0 mt-1 text-[15.5px] leading-[1.55] whitespace-pre-line">{r.answer}</dd>
          </div>
        ))}
      </dl>
      {long ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll((v) => !v)}
          className="no-print mt-2 inline-flex min-h-[40px] cursor-pointer items-center border-0 bg-transparent p-0 font-app text-[13px] font-semibold text-[var(--t-text)] underline underline-offset-[3px]"
        >
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </>
  )
}
