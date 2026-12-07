'use client'

import { useActionState, useEffect, useState } from 'react'
import { toggleLessonDone, type DoneState } from './actions'

// The lesson reader's interactive parts. They get plain props from the server page and never import
// server code.

/** Copies an asset's plain text. Says so for a moment, and says plainly when the browser refuses. */
export function CopyButton({ text, label, idle = 'Copy' }: { text: string; label: string; idle?: string }) {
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
      <span aria-live="polite">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : idle}</span>
    </button>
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
