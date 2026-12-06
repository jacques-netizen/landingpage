'use client'

import { Button, ErrorState } from '@mde/ui'
import { readThemeCookie, THEME_COOKIE } from '@/designed/themes'

// The module screens' error state. An error boundary is a client component, so it does not render the
// member frame (a server component); it draws the same themed page and offers a retry and a way back.
export function ModulesError({ reset, what }: { reset: () => void; what: string }) {
  const cookie =
    typeof document === 'undefined' ? undefined : document.cookie.match(new RegExp(`${THEME_COOKIE}=(\\w+)`))?.[1]
  const theme = readThemeCookie(cookie)
  return (
    <div
      data-theme={theme === 'light' ? 'glass' : 'dark'}
      className="box-border min-h-screen px-6 pt-10 pb-24 font-app text-[var(--t-text)] max-sm:px-3 max-sm:pt-4"
      style={{ background: 'var(--t-page)' }}
    >
      <div className="mx-auto max-w-[1240px] rounded-[38px] border border-solid border-[var(--t-glass-line)] bg-[var(--t-glass-bg)] p-4 backdrop-blur-[20px] max-sm:rounded-[28px]">
        <ErrorState
          tone="app"
          title={`Could not load ${what}.`}
          body="Your progress is saved. Check your connection and try again."
          action={
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Button tone="app" size="sm" onClick={reset}>
                Try again
              </Button>
              <a href="/member" className="text-[13px] font-semibold text-[var(--t-text)]">
                Back to the member area
              </a>
            </div>
          }
        />
      </div>
    </div>
  )
}
