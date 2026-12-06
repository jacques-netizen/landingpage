'use client'

import { useActionState, useEffect, useState } from 'react'
import type { Inline } from '@/member/modules/types'
import { toggleLessonDone, type DoneState } from './actions'

// The lesson reader's interactive parts. They get plain props from the server page and never import
// server code.

function RunsText({ runs }: { runs: Inline }) {
  return (
    <>
      {runs.map((r, i) => {
        let node: React.ReactNode = r.text
        if (r.italic) node = <em>{node}</em>
        if (r.bold) node = <strong className="font-bold">{node}</strong>
        if (r.href)
          node = (
            <a href={r.href} className="text-[var(--t-text)] underline underline-offset-[3px]">
              {node}
            </a>
          )
        return <span key={i}>{node}</span>
      })}
    </>
  )
}

/** Copies an asset's plain text. Says so for a moment, and says plainly when the browser refuses. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const t = setTimeout(() => setState('idle'), 2400)
    return () => clearTimeout(t)
  }, [state])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      className="no-print box-border inline-flex h-9 min-w-[72px] cursor-pointer items-center justify-center rounded-pill border border-solid border-[var(--t-hair2)] bg-transparent px-4 font-app text-[12.5px] font-semibold text-[var(--t-text)] transition-colors duration-150 hover:bg-[var(--t-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t-text)]"
    >
      <span aria-live="polite">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : 'Copy'}</span>
    </button>
  )
}

const readTicks = (key: string): number[] => {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(key) ?? '[]')
    return Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)) : []
  } catch {
    return []
  }
}

/** A checklist the member can tick. Ticks stay in this browser only (localStorage), per lesson. */
export function Checklist({ storageKey, items }: { storageKey: string; items: readonly Inline[] }) {
  const [ticked, setTicked] = useState<Set<number>>(() => new Set())
  useEffect(() => {
    // Read after mount so the server and first client render match.
    setTicked(new Set(readTicks(storageKey)))
  }, [storageKey])
  const toggle = (i: number) => {
    setTicked((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      try {
        window.localStorage.setItem(storageKey, JSON.stringify([...next]))
      } catch {
        // Private browsing or storage full: the ticks still work until the page is left.
      }
      return next
    })
  }
  return (
    <ul className="my-3 list-none p-0">
      {items.map((item, i) => {
        const id = `${storageKey}:${i}`
        const on = ticked.has(i)
        return (
          <li key={i} className="border-0 border-t border-solid border-[var(--t-hair)] first:border-t-0">
            <label htmlFor={id} className="flex min-h-[44px] cursor-pointer items-start gap-3 py-[10px]">
              <input
                id={id}
                type="checkbox"
                checked={on}
                onChange={() => toggle(i)}
                className="mt-[5px] size-[17px] flex-none cursor-pointer accent-[var(--t-accent-ink)]"
              />
              <span className={on ? 'text-[var(--t-muted)] line-through decoration-[var(--t-hair2)]' : ''}>
                <RunsText runs={item} />
              </span>
            </label>
          </li>
        )
      })}
    </ul>
  )
}

/** "Mark as done", or the done note with Undo. Works as a plain form without JavaScript too. */
export function MarkDone({ lessonKey, done }: { lessonKey: string; done: boolean }) {
  const [state, action, pending] = useActionState<DoneState, FormData>(toggleLessonDone, {})
  return (
    <form action={action} className="no-print flex flex-wrap items-center gap-x-5 gap-y-3">
      <input type="hidden" name="key" value={lessonKey} />
      <input type="hidden" name="done" value={done ? '0' : '1'} />
      {done ? (
        <>
          <p className="m-0 inline-flex items-center gap-2 text-[15px] font-semibold" role="status">
            <svg
              viewBox="0 0 16 16"
              width="16"
              height="16"
              aria-hidden
              fill="none"
              className="text-[var(--t-accent-ink)]"
            >
              <path d="M3 8.5l3.2 3L13 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            You marked this lesson as done.
          </p>
          <button
            type="submit"
            disabled={pending}
            aria-busy={pending || undefined}
            className="inline-flex h-10 cursor-pointer items-center rounded-pill border border-solid border-[var(--t-hair2)] bg-transparent px-5 font-app text-[13px] font-semibold text-[var(--t-text)] hover:bg-[var(--t-soft)] disabled:cursor-default disabled:opacity-60"
          >
            {pending ? 'Saving' : 'Undo'}
          </button>
        </>
      ) : (
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending || undefined}
          className="inline-flex h-12 cursor-pointer items-center gap-3 rounded-[14px] border-0 bg-[var(--t-btn)] px-[26px] font-app text-[14px] font-bold text-[var(--t-btn-text)] transition-transform duration-150 ease-calm hover:-translate-y-px active:scale-[0.98] disabled:cursor-default disabled:opacity-70"
        >
          {pending ? 'Saving' : 'Mark as done'}
        </button>
      )}
      {state.error ? (
        <p role="alert" className="m-0 basis-full text-[13px] font-semibold text-[#E5675C]">
          {state.error}
        </p>
      ) : null}
    </form>
  )
}
