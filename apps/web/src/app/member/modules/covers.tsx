import type { ReactNode } from 'react'

// Module covers (CONTENT-V2.md section 4, owner 2026-12-07): the title set large in the serif, the order
// small, and one plain abstract line motif per module, drawn in SVG from the theme tokens. The motif is
// picked by the module's order, so every module looks different and all of them look like one family.

const two = (n: number) => String(n).padStart(2, '0')

/** Each motif draws in a 200 by 200 box, in thin lines; the accent picks out one element. */
const MOTIFS: ((accent: string, line: string) => ReactNode)[] = [
  // Concentric arcs from a corner.
  (a, l) => (
    <>
      {[40, 70, 100, 130, 160].map((r, i) => (
        <path key={r} d={`M200 ${200 - r} A${r} ${r} 0 0 0 ${200 - r} 200`} stroke={i === 2 ? a : l} />
      ))}
    </>
  ),
  // Parallel diagonals, one picked out.
  (a, l) => (
    <>
      {Array.from({ length: 9 }, (_, i) => (
        <line key={i} x1={i * 25 - 20} y1="200" x2={i * 25 + 80} y2="0" stroke={i === 5 ? a : l} />
      ))}
    </>
  ),
  // A single wave over a rule.
  (a, l) => (
    <>
      <line x1="0" y1="140" x2="200" y2="140" stroke={l} />
      <path d="M0 100 C 35 40, 65 40, 100 100 S 165 160, 200 100" stroke={a} />
    </>
  ),
  // Nested squares, turning.
  (a, l) => (
    <>
      {[150, 115, 80, 45].map((s, i) => (
        <rect
          key={s}
          x={100 - s / 2}
          y={100 - s / 2}
          width={s}
          height={s}
          transform={`rotate(${i * 11} 100 100)`}
          stroke={i === 3 ? a : l}
        />
      ))}
    </>
  ),
  // A staircase line.
  (a, l) => (
    <>
      <path d="M10 190 H50 V150 H90 V110 H130 V70 H170 V30 H195" stroke={a} />
      <line x1="10" y1="195" x2="195" y2="195" stroke={l} />
    </>
  ),
  // Rays from a point.
  (a, l) => (
    <>
      {Array.from({ length: 8 }, (_, i) => {
        const t = (Math.PI / 2) * (i / 7)
        return (
          <line key={i} x1="0" y1="200" x2={200 * Math.cos(t)} y2={200 - 200 * Math.sin(t)} stroke={i === 4 ? a : l} />
        )
      })}
    </>
  ),
  // Lines of varying length, like a written page.
  (a, l) => (
    <>
      {[150, 110, 170, 90, 135, 60].map((w, i) => (
        <line key={i} x1="20" y1={40 + i * 24} x2={20 + w} y2={40 + i * 24} stroke={i === 3 ? a : l} />
      ))}
    </>
  ),
  // Overlapping circles in a row.
  (a, l) => (
    <>
      {[45, 80, 115, 150].map((cx, i) => (
        <circle key={cx} cx={cx} cy="110" r="42" stroke={i === 1 ? a : l} />
      ))}
    </>
  ),
  // A frame with a smaller frame inside, set off centre: a storefront window.
  (a, l) => (
    <>
      <rect x="30" y="30" width="140" height="150" rx="16" stroke={l} />
      <rect x="55" y="60" width="90" height="60" rx="8" stroke={a} />
      <line x1="55" y1="145" x2="145" y2="145" stroke={l} />
    </>
  ),
  // Two curves meeting: a conversation.
  (a, l) => (
    <>
      <path d="M10 60 C 90 60, 110 140, 190 140" stroke={l} />
      <path d="M10 140 C 90 140, 110 60, 190 60" stroke={a} />
    </>
  ),
  // A spiral.
  (a) => (
    <path
      d={Array.from({ length: 60 }, (_, i) => {
        const t = i * 0.32
        const r = 6 + i * 1.45
        return `${i ? 'L' : 'M'}${(100 + r * Math.cos(t)).toFixed(1)} ${(100 + r * Math.sin(t)).toFixed(1)}`
      }).join(' ')}
      stroke={a}
    />
  ),
  // A grid of short ticks.
  (a, l) => (
    <>
      {Array.from({ length: 25 }, (_, i) => {
        const x = 30 + (i % 5) * 35
        const y = 30 + Math.floor(i / 5) * 35
        return <line key={i} x1={x} y1={y} x2={x + 14} y2={y} stroke={i === 12 ? a : l} />
      })}
    </>
  ),
]

export function Motif({ order, className = '' }: { order: number; className?: string }) {
  const draw = MOTIFS[(Math.max(1, order) - 1) % MOTIFS.length]!
  return (
    <svg aria-hidden viewBox="0 0 200 200" fill="none" strokeWidth="1.3" strokeLinecap="round" className={className}>
      {draw('var(--t-accent-ink)', 'var(--t-hair2)')}
    </svg>
  )
}

/** A module's cover: the order small with the motif beside it, then the title large in the serif under them. */
export function ModuleCover({
  order,
  title,
  size = 'card',
  headingLevel = 'h2',
}: {
  order: number
  title: string
  size?: 'card' | 'page'
  headingLevel?: 'h1' | 'h2' | 'span'
}) {
  const H = headingLevel
  const page = size === 'page'
  return (
    <div
      className={`relative box-border flex flex-col justify-between overflow-hidden rounded-[24px] border border-solid border-[var(--t-hair)] bg-[var(--t-glass-bg)] ${
        page ? 'p-8 max-sm:p-6' : 'p-6 max-sm:p-5'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="font-serif text-[17px] text-[var(--t-muted)] tabular-nums">{two(order)}</span>
        <Motif
          order={order}
          className={`pointer-events-none -mt-2 -mr-2 flex-none ${page ? 'size-[170px] max-sm:size-[118px]' : 'size-[118px] max-sm:size-[104px]'}`}
        />
      </div>
      <H
        className={`mt-4 mb-0 font-serif font-normal tracking-[-0.02em] ${
          page ? 'text-[56px] leading-[1.02] max-sm:text-[40px]' : 'text-[34px] leading-[1.05] max-sm:text-[30px]'
        }`}
      >
        {title}
      </H>
    </div>
  )
}
