import type { ReactNode } from 'react'

// Shared look for the member campaign screens: the member home's serif headlines, hairline rows and gold
// button. Not in the mockups; built from the mockups' fonts, colours and tokens.

export const goldButton =
  'inline-flex h-11 items-center gap-2 rounded-[14px] bg-gold-soft px-[22px] text-[14px] font-bold text-ink no-underline hover:text-ink'
export const glassButton =
  'inline-flex h-11 items-center gap-2 rounded-[14px] border border-solid border-[var(--t-glass-line)] bg-[var(--t-glass-bg)] px-[22px] text-[14px] font-semibold text-[var(--t-text)] no-underline backdrop-blur-[20px] hover:text-[var(--t-text)]'
export const quietLink = 'text-[14px] font-semibold text-[var(--t-text)] underline-offset-4 hover:underline'
export const sectionTitle = 'm-0 font-serif text-[30px] leading-[1.1] font-normal max-sm:text-[26px]'
export const hairTop = 'border-0 border-t border-solid border-[var(--t-hair)]'
export const muted = 'text-[var(--t-muted)]'

export function Page({ children }: { children: ReactNode }) {
  return <div className="px-4 pt-6 pb-10 max-sm:px-2 max-sm:pt-4">{children}</div>
}

export function Headline({ title, em, lead }: { title: string; em?: string; lead?: ReactNode }) {
  return (
    <header className="max-w-[720px]">
      <h1 className="m-0 font-serif text-[56px] leading-[1] font-normal tracking-[-0.02em] break-words max-sm:text-[38px]">
        {title}
        {em ? (
          <>
            <br />
            <em>{em}</em>
          </>
        ) : null}
      </h1>
      {lead ? <p className={`mt-5 mb-0 max-w-[560px] text-[15px] leading-[1.6] ${muted}`}>{lead}</p> : null}
    </header>
  )
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className={`mb-8 inline-block text-[13px] font-semibold no-underline ${muted} hover:text-[var(--t-text)]`}
    >
      <span aria-hidden>←</span> {children}
    </a>
  )
}

/** A label and its value on one hairline row. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={`${hairTop} grid grid-cols-[200px_1fr] gap-6 py-4 max-sm:grid-cols-1 max-sm:gap-1`}>
      <dt className={`text-[13px] ${muted}`}>{label}</dt>
      <dd className="m-0 min-w-0 text-[15px] leading-[1.55] break-words">{children}</dd>
    </div>
  )
}

export function Banner({ kind, children }: { kind: 'ok' | 'bad' | 'info'; children: ReactNode }) {
  const line = kind === 'ok' ? '#4FB286' : kind === 'bad' ? '#E5675C' : 'var(--t-accent-ink)'
  return (
    <p
      role={kind === 'bad' ? 'alert' : 'status'}
      className="m-0 mb-8 max-w-[720px] border-0 border-l-2 border-solid py-1 pl-4 text-[15px] leading-[1.55]"
      style={{ borderColor: line }}
    >
      {children}
    </p>
  )
}

export const dayLabel = (d: Date) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
