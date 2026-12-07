'use client'

import Link from 'next/link'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

// The lesson as steps (CONTENT-V2.md section 1, owner 2026-12-07). Every step is rendered on the server;
// this shows one at a time. The step lives in the URL hash (#step-3, or #all for one page) so reload and
// the browser's Back work. Next and Back buttons (fixed at the bottom on a phone), left and right swipe,
// and the arrow keys move between steps; focus goes to the new step's heading.

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

type Mode = { step: number; all: boolean }

function fromHash(count: number): Mode {
  const h = typeof window === 'undefined' ? '' : window.location.hash
  if (h === '#all') return { step: 0, all: true }
  const m = /^#step-(\d+)$/.exec(h)
  const n = m ? Number(m[1]) - 1 : 0
  return { step: Math.min(Math.max(n, 0), count - 1), all: false }
}

/** Runs before the page is painted (from the server HTML), so a reload on step 5 never flashes step 1. */
const preScript = (count: number) =>
  `(function(){var s=document.currentScript.previousElementSibling,h=location.hash,n=0;if(h==='#all'){s.setAttribute('data-mode','all');return}var m=/^#step-(\\d+)$/.exec(h);if(m)n=Math.min(Math.max(+m[1]-1,0),${count - 1});s.setAttribute('data-cur',String(n))})()`

/** CSS that shows only the current step, for up to `count` steps. */
export function stepperCss(count: number) {
  const rules = Array.from(
    { length: count },
    (_, i) => `.lesson-steps[data-mode="steps"][data-cur="${i}"]>.lesson-step[data-step="${i}"]{display:block}`,
  ).join('')
  return `.lesson-steps[data-mode="steps"]>.lesson-step{display:none}${rules}
@media (prefers-reduced-motion:no-preference){.lesson-steps[data-mode="steps"]>.lesson-step{animation:mde-fade .22s ease-out}}
@media print{.lesson-steps>.lesson-step{display:block!important;animation:none!important}}`
}

function editable(el: EventTarget | null) {
  return el instanceof HTMLElement && !!el.closest('input, textarea, select, [contenteditable="true"]')
}

/** True when the touch started inside something that scrolls sideways (a table, a chart, a field). */
function scrollsSideways(el: EventTarget | null, stop: HTMLElement) {
  for (let n = el instanceof HTMLElement ? el : null; n && n !== stop; n = n.parentElement) {
    const ox = getComputedStyle(n).overflowX
    if ((ox === 'auto' || ox === 'scroll') && n.scrollWidth > n.clientWidth) return true
  }
  return false
}

const btn =
  'box-border inline-flex h-12 min-w-[112px] cursor-pointer items-center justify-center gap-2 rounded-[14px] px-5 font-app text-[14px] font-bold no-underline transition-transform duration-150 ease-calm active:scale-[0.98] disabled:cursor-default disabled:opacity-40'
const primary = `${btn} border-0 bg-[var(--t-btn)] text-[var(--t-btn-text)] hover:text-[var(--t-btn-text)]`
const secondary = `${btn} border border-solid border-[var(--t-hair2)] bg-transparent text-[var(--t-text)] hover:bg-[var(--t-soft)]`

export function LessonStepper({
  count,
  titles,
  next,
  children,
}: {
  count: number
  /** Plain step titles, for the step counter's accessible name. */
  titles: readonly string[]
  /** Where the last step's button goes: the next lesson, or the modules list after the last lesson. */
  next: { href: string; label: string }
  children: ReactNode
}) {
  const [mode, setMode] = useState<Mode>({ step: 0, all: false })
  const [typing, setTyping] = useState(false)
  // The phone bar is drawn into <body>: the frame's glass blur would otherwise pin "fixed" to the frame.
  const [portal, setPortal] = useState<{ theme: string } | null>(null)
  useEffect(() => {
    setPortal({ theme: box.current?.closest('[data-theme]')?.getAttribute('data-theme') ?? 'dark' })
  }, [])
  const box = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  useIsoLayoutEffect(() => {
    setMode(fromHash(count))
    const onPop = () => {
      moved.current = true
      setMode(fromHash(count))
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener('hashchange', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('hashchange', onPop)
    }
  }, [count])

  const go = useCallback((to: Mode) => {
    moved.current = true
    window.history.pushState(window.history.state, '', to.all ? '#all' : `#step-${to.step + 1}`)
    setMode(to)
  }, [])
  const step = mode.step
  const canBack = step > 0
  const canNext = step < count - 1
  const back = useCallback(() => canBack && go({ step: step - 1, all: false }), [canBack, go, step])
  const forward = useCallback(() => canNext && go({ step: step + 1, all: false }), [canNext, go, step])

  // After a move: the top of the new step in view, and focus on its heading for screen readers.
  useEffect(() => {
    if (!moved.current || !box.current) return
    moved.current = false
    const target = mode.all ? box.current : box.current.querySelector<HTMLElement>(`.lesson-step[data-step="${step}"]`)
    if (!target) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (target.getBoundingClientRect().top < 0)
      target.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
    target.querySelector<HTMLElement>('[data-step-heading]')?.focus({ preventScroll: true })
  }, [mode, step])

  // Arrow keys on a keyboard, unless the member is typing.
  useEffect(() => {
    if (mode.all) return
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || editable(e.target)) return
      if (e.key === 'ArrowRight') forward()
      else if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode.all, forward, back])

  // Swipe left for Next and right for Back, except from a text field or something that scrolls sideways.
  useEffect(() => {
    const el = box.current
    if (!el || mode.all) return
    let start: { x: number; y: number; t: number } | null = null
    const down = (e: TouchEvent) => {
      const t = e.touches[0]
      start =
        e.touches.length === 1 && t && !editable(e.target) && !scrollsSideways(e.target, el)
          ? { x: t.clientX, y: t.clientY, t: Date.now() }
          : null
    }
    const up = (e: TouchEvent) => {
      const t = e.changedTouches[0]
      if (!start || !t) return
      const dx = t.clientX - start.x
      const dy = t.clientY - start.y
      const quick = Date.now() - start.t < 800
      start = null
      if (!quick || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return
      if (dx < 0) forward()
      else back()
    }
    el.addEventListener('touchstart', down, { passive: true })
    el.addEventListener('touchend', up, { passive: true })
    return () => {
      el.removeEventListener('touchstart', down)
      el.removeEventListener('touchend', up)
    }
  }, [mode.all, forward, back])

  // While a text field has focus (the phone keyboard is up) the fixed bar steps aside, so it never covers
  // what is being typed.
  useEffect(() => {
    const on = (e: FocusEvent) => setTyping(editable(e.target))
    const off = () => setTimeout(() => setTyping(editable(document.activeElement)), 0)
    document.addEventListener('focusin', on)
    document.addEventListener('focusout', off)
    return () => {
      document.removeEventListener('focusin', on)
      document.removeEventListener('focusout', off)
    }
  }, [])

  const pct = Math.round(((step + 1) * 100) / count)
  const buttons = (phone: boolean) => (
    <>
      <button type="button" onClick={back} disabled={!canBack} className={secondary}>
        <span aria-hidden>←</span> Back
      </button>
      {phone ? (
        <span aria-hidden className="text-[12.5px] font-semibold text-[var(--t-muted)] tabular-nums">
          {step + 1} / {count}
        </span>
      ) : null}
      {canNext ? (
        <button type="button" onClick={forward} className={primary}>
          Next <span aria-hidden>→</span>
        </button>
      ) : (
        <Link href={next.href} className={primary}>
          {next.label} <span aria-hidden>→</span>
        </Link>
      )}
    </>
  )
  return (
    <>
      <style>{stepperCss(count)}</style>
      <noscript>
        <style>{'.lesson-steps>.lesson-step{display:block!important}.lesson-stepper-ui{display:none!important}'}</style>
      </noscript>

      <div className="lesson-stepper-ui no-print mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {mode.all ? (
          <span className="text-[13px] font-semibold text-[var(--t-muted)]">The whole lesson on one page</span>
        ) : (
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-[var(--t-muted)]" aria-live="polite">
              Step {step + 1} of {count}
              <span className="sr-only">: {titles[step]}</span>
            </span>
            <span
              aria-hidden
              className="mt-2 block h-[2px] w-full max-w-[320px] overflow-hidden rounded-full bg-[var(--t-hair)]"
            >
              <span
                className="block h-full rounded-full bg-[var(--t-accent-ink)] transition-[width] duration-300 ease-calm motion-reduce:transition-none"
                style={{ width: `${pct}%` }}
              />
            </span>
          </span>
        )}
        <button
          type="button"
          onClick={() => go({ step: mode.all ? 0 : step, all: !mode.all })}
          className="inline-flex min-h-[44px] cursor-pointer items-center border-0 bg-transparent p-0 font-app text-[13px] font-semibold text-[var(--t-text)] underline decoration-[var(--t-hair2)] underline-offset-[4px] hover:decoration-current"
        >
          {mode.all ? 'Read step by step' : 'Read as one page'}
        </button>
      </div>

      <div
        ref={box}
        className="lesson-steps"
        data-mode={mode.all ? 'all' : 'steps'}
        data-cur={String(step)}
        suppressHydrationWarning
      >
        {children}
      </div>
      <script dangerouslySetInnerHTML={{ __html: preScript(count) }} suppressHydrationWarning />

      {mode.all ? null : (
        <>
          {/* Room under the last line on a phone, so the fixed bar never covers it. */}
          <div aria-hidden className="h-[92px] sm:hidden" />
          <nav
            aria-label="Lesson steps"
            className="lesson-stepper-ui no-print mt-10 flex items-center justify-between gap-3 border-0 border-t border-solid border-[var(--t-hair)] pt-6 max-sm:hidden"
          >
            {buttons(false)}
          </nav>
          {portal
            ? createPortal(
                <div data-theme={portal.theme} className="contents">
                  <nav
                    aria-label="Lesson steps"
                    className={`lesson-stepper-ui no-print fixed inset-x-0 bottom-0 z-30 box-border flex items-center justify-between gap-3 border-0 border-t border-solid border-[var(--t-hair)] bg-[var(--t-pop)] px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] font-app text-[var(--t-text)] backdrop-blur-[18px] sm:hidden print:hidden ${typing ? 'hidden' : ''}`}
                  >
                    {buttons(true)}
                  </nav>
                </div>,
                document.body,
              )
            : null}
        </>
      )}
    </>
  )
}
