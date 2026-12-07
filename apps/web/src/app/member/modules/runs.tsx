import type { ReactNode } from 'react'
import type { Inline, Run } from '@/member/modules/types'

// Inline text runs (plain, bold, italic, links). No directive: server and client components both use it.
// Template blanks are drawn by `blank` when given (the template's inline fields), else as "[words]".

export function Runs({ runs, blank }: { runs: Inline; blank?: (r: Run & { blank: number }) => ReactNode }) {
  return (
    <>
      {runs.map((r, i) => {
        if (r.blank !== undefined)
          return <span key={i}>{blank ? blank(r as Run & { blank: number }) : `[${r.text}]`}</span>
        let node: ReactNode = r.text
        if (r.italic) node = <em>{node}</em>
        if (r.bold) node = <strong className="font-bold">{node}</strong>
        if (r.href) {
          const external = /^https?:/.test(r.href)
          node = (
            <a
              href={r.href}
              className="text-[var(--t-text)] underline decoration-[var(--t-muted)] underline-offset-[3px] hover:text-[var(--t-accent-ink)] hover:decoration-current"
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
              {node}
            </a>
          )
        }
        return <span key={i}>{node}</span>
      })}
    </>
  )
}
