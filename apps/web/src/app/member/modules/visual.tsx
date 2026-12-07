import type { CSSProperties, ReactNode } from 'react'
import type { Chart, Chat, Diagram, DiagramItem, Profile, Script, ScriptLine } from '@/member/modules/types'

// The lesson reader's drawn blocks (CONTENT-V2.md, owner 2026-12-07): diagrams, chat threads, profile
// mocks, scripts and charts. Server components, drawn with HTML and SVG line work from the theme tokens
// only, so they stay crisp in Dark and Glass. All words are real text (they wrap and can be selected);
// SVG is only lines and shapes. Laid out for a 390px phone first, wider through container queries.

const ACCENT = 'var(--t-accent-ink)'

/** A block's frame: the title above in the serif, the optional note under it. */
function Figure({
  title,
  note,
  label,
  children,
}: {
  title: string
  note?: string
  /** A short description for screen readers of what kind of picture this is. */
  label: string
  children: ReactNode
}) {
  return (
    <figure className="lesson-visual @container mx-0 my-9">
      <figcaption className="mb-5">
        <span className="block font-serif text-[23px] leading-[1.2] tracking-[-0.01em]">{title}</span>
        <span className="sr-only">{label}</span>
      </figcaption>
      {children}
      {note ? <p className="mt-4 mb-0 text-[14px] leading-[1.55] text-[var(--t-muted)]">{note}</p> : null}
    </figure>
  )
}

function ItemText({ item, center = false }: { item: DiagramItem; center?: boolean }) {
  return (
    <>
      <span className={`block text-[15.5px] leading-[1.4] font-semibold ${center ? 'text-center' : ''}`}>
        {item.label}
      </span>
      {item.caption ? (
        <span className={`mt-1 block text-[13.5px] leading-[1.5] text-[var(--t-muted)] ${center ? 'text-center' : ''}`}>
          {item.caption}
        </span>
      ) : null}
    </>
  )
}

const Arrow = ({ dir }: { dir: 'down' | 'right' }) => (
  <svg
    aria-hidden
    viewBox="0 0 16 24"
    width="16"
    height="24"
    className={`block flex-none text-[var(--t-muted)] ${dir === 'right' ? 'rotate-[-90deg]' : ''}`}
    fill="none"
  >
    <path d="M8 2v18M3 15l5 5 5-5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
)

const card = 'box-border rounded-[14px] border border-solid border-[var(--t-hair2)] px-4 py-3'

function Flow({ items }: { items: readonly DiagramItem[] }) {
  // Side by side when there is room and few enough items; stacked on a phone.
  const row = items.length <= 4
  return (
    <ol className={`m-0 flex list-none flex-col items-stretch p-0 ${row ? '@xl:flex-row' : ''}`}>
      {items.map((item, i) => (
        <li key={i} className={`flex min-w-0 flex-col items-center ${row ? '@xl:flex-1 @xl:flex-row' : ''}`}>
          <div className={`${card} w-full min-w-0 ${row ? '@xl:h-full' : ''}`}>
            <ItemText item={item} />
          </div>
          {i < items.length - 1 ? (
            <>
              <span className={`py-1 ${row ? '@xl:hidden' : ''}`}>
                <Arrow dir="down" />
              </span>
              {row ? (
                <span className="hidden px-1 @xl:block">
                  <Arrow dir="right" />
                </span>
              ) : null}
            </>
          ) : null}
        </li>
      ))}
    </ol>
  )
}

/** A loop: the items stacked, and a rail on the left that runs from the last item back to the first. */
function Cycle({ items }: { items: readonly DiagramItem[] }) {
  const line = 'absolute border-0 border-solid border-[var(--t-accent-ink)]'
  return (
    <ol className="m-0 list-none p-0">
      {items.map((item, i) => {
        const first = i === 0
        const last = i === items.length - 1
        return (
          <li key={i} className="relative pl-9">
            {/* The return rail: down the left from the first item's label to the last one's. */}
            <span
              aria-hidden
              className={`${line} left-[10px] border-l-[1.5px]`}
              style={{ top: first ? 23 : 0, bottom: last ? undefined : 0, height: last ? 23 : undefined }}
            />
            {first || last ? (
              <span aria-hidden className={`${line} left-[10px] top-[23px] w-[22px] border-t-[1.5px]`} />
            ) : null}
            {first ? (
              <svg aria-hidden viewBox="0 0 8 10" width="8" height="10" className="absolute top-[18px] left-[27px]">
                <path d="M0 0l8 5-8 5z" fill={ACCENT} />
              </svg>
            ) : null}
            <div className={card}>
              <ItemText item={item} />
            </div>
            {!last ? (
              <span className="flex justify-center py-1">
                <Arrow dir="down" />
              </span>
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}

/** Layers, first on top, widening down to the foundation. */
function Stack({ items }: { items: readonly DiagramItem[] }) {
  const n = items.length
  return (
    <ol className="m-0 flex list-none flex-col items-center gap-[6px] p-0">
      {items.map((item, i) => {
        const base = i === n - 1
        const width = n === 1 ? 100 : 72 + (28 * i) / (n - 1)
        return (
          <li
            key={i}
            className={`${card} ${base ? 'border-[var(--t-accent-ink)]' : ''} px-3`}
            style={{ width: `${width}%` }}
          >
            <ItemText item={item} center />
          </li>
        )
      })}
    </ol>
  )
}

/** Stages narrowing down, each drawn as a trapezoid behind its words. */
function Funnel({ items }: { items: readonly DiagramItem[] }) {
  const n = items.length
  const step = 46 / n
  return (
    <ol className="m-0 flex list-none flex-col gap-[4px] p-0">
      {items.map((item, i) => {
        const top = 100 - step * i
        const bottom = 100 - step * (i + 1)
        const pts = `${(100 - top) / 2},0 ${(100 + top) / 2},0 ${(100 + bottom) / 2},100 ${(100 - bottom) / 2},100`
        return (
          <li key={i} className="relative flex justify-center px-2 py-4">
            <svg
              aria-hidden
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible"
            >
              <polygon
                points={pts}
                fill={ACCENT}
                fillOpacity={0.05 + (0.1 * i) / Math.max(1, n - 1)}
                stroke={i === n - 1 ? ACCENT : 'var(--t-hair2)'}
                strokeWidth="1.2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="relative min-w-0" style={{ width: `${bottom - 8}%` }}>
              <ItemText item={item} center />
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** One bar split into segments by weight: down the left on a phone, across on a wide screen. */
function Timeline({ items }: { items: readonly DiagramItem[] }) {
  const tone = (i: number): CSSProperties => ({ background: ACCENT, opacity: i % 2 ? 0.45 : 1 })
  return (
    <>
      <ol className="m-0 flex list-none flex-col p-0 @xl:hidden">
        {items.map((item, i) => (
          <li
            key={i}
            className="grid grid-cols-[8px_minmax(0,1fr)] gap-x-4"
            style={{ minHeight: `${(item.weight ?? 1) * 34 + 18}px` }}
          >
            <span aria-hidden className="mb-[3px] block rounded-[3px]" style={tone(i)} />
            <span className="pb-4">
              <ItemText item={item} />
            </span>
          </li>
        ))}
      </ol>
      <ol className="m-0 hidden list-none gap-[3px] p-0 @xl:flex">
        {items.map((item, i) => (
          <li key={i} className="min-w-[96px]" style={{ flex: `${item.weight ?? 1} 1 0` }}>
            <span aria-hidden className="mb-3 block h-2 rounded-[3px]" style={tone(i)} />
            <span className="block pr-3">
              <ItemText item={item} />
            </span>
          </li>
        ))}
      </ol>
    </>
  )
}

function Compare({
  left,
  right,
  rows,
}: {
  left: string
  right: string
  rows: readonly { left: string; right: string }[]
}) {
  const cell = 'min-w-0 py-3 text-[14.5px] leading-[1.5]'
  return (
    <div className="grid grid-cols-2" role="table" aria-label={`${left} compared with ${right}`}>
      <div role="row" className="contents">
        <span role="columnheader" className="pr-4 pb-3 font-serif text-[21px] leading-[1.2]">
          {left}
        </span>
        <span
          role="columnheader"
          className="border-0 border-l border-solid border-[var(--t-hair2)] pb-3 pl-4 font-serif text-[21px] leading-[1.2]"
        >
          {right}
        </span>
      </div>
      {rows.map((r, i) => (
        <div role="row" key={i} className="contents">
          <span role="cell" className={`${cell} border-0 border-t border-solid border-[var(--t-hair)] pr-4`}>
            {r.left}
          </span>
          <span
            role="cell"
            className={`${cell} border-0 border-t border-l border-solid border-[var(--t-hair)] border-l-[var(--t-hair2)] pl-4`}
          >
            {r.right}
          </span>
        </div>
      ))}
    </div>
  )
}

const DIAGRAM_LABEL: Record<Diagram['shape'], (n: number) => string> = {
  flow: (n) => `A flow of ${n} steps, in order.`,
  cycle: (n) => `A cycle of ${n} steps; after the last step it starts again at the first.`,
  stack: (n) => `A stack of ${n} layers, from the top layer down to the foundation.`,
  funnel: (n) => `A funnel of ${n} stages, from the widest to the narrowest.`,
  timeline: (n) => `A timeline of ${n} parts, in order.`,
  compare: (n) => `A comparison in two columns, ${n} rows.`,
}

export function DiagramBlock({ block }: { block: Diagram }) {
  const n = block.shape === 'compare' ? block.rows.length : block.items.length
  return (
    <Figure title={block.title} note={block.note} label={DIAGRAM_LABEL[block.shape](n)}>
      {block.shape === 'compare' ? (
        <Compare left={block.left} right={block.right} rows={block.rows} />
      ) : block.shape === 'flow' ? (
        <Flow items={block.items} />
      ) : block.shape === 'cycle' ? (
        <Cycle items={block.items} />
      ) : block.shape === 'stack' ? (
        <Stack items={block.items} />
      ) : block.shape === 'funnel' ? (
        <Funnel items={block.items} />
      ) : (
        <Timeline items={block.items} />
      )}
    </Figure>
  )
}

const SPEAKER = { them: 'Them', you: 'You', ai: 'AI assistant' } as const

export function ChatBlock({ block }: { block: Chat }) {
  return (
    <Figure title={block.title} label="A message thread.">
      <ol className="m-0 list-none p-0">
        {block.messages.map((m, i) => {
          const mine = m.from === 'you'
          const newSpeaker = i === 0 || block.messages[i - 1]!.from !== m.from
          return (
            <li
              key={i}
              className={`grid gap-x-6 @2xl:grid-cols-[minmax(0,1fr)_200px] ${newSpeaker ? 'mt-4 first:mt-0' : 'mt-[6px]'}`}
            >
              <div className={`flex min-w-0 flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <span
                  className={`mb-1 px-1 text-[12px] font-semibold text-[var(--t-muted)] ${newSpeaker ? '' : 'sr-only'}`}
                >
                  {SPEAKER[m.from]}
                </span>
                <p
                  className={`m-0 max-w-[86%] px-4 py-[10px] text-[15px] leading-[1.5] ${
                    mine
                      ? 'rounded-[18px] rounded-br-[6px] bg-[var(--t-btn)] text-[var(--t-btn-text)]'
                      : 'rounded-[18px] rounded-bl-[6px] border border-solid border-[var(--t-hair2)] bg-[var(--t-glass-bg)]'
                  }`}
                >
                  {m.text}
                </p>
              </div>
              {m.note ? (
                <p
                  className={`mt-2 mb-1 border-0 border-l-2 border-solid border-[var(--t-accent-ink)] pl-3 text-[13.5px] leading-[1.5] text-[var(--t-muted)] @2xl:mt-6 ${mine ? 'ml-auto max-w-[86%] @2xl:ml-0 @2xl:max-w-none' : 'max-w-[86%] @2xl:max-w-none'}`}
                >
                  {m.note}
                </p>
              ) : null}
            </li>
          )
        })}
      </ol>
    </Figure>
  )
}

const PLATFORM_LABEL = { instagram: 'Instagram', linkedin: 'LinkedIn', tiktok: 'TikTok' } as const

function Avatar({ name, size }: { name: string; size: number }) {
  return (
    <span
      aria-hidden
      className="flex flex-none items-center justify-center rounded-full border border-solid border-[var(--t-hair2)] bg-[var(--t-soft)] font-serif text-[var(--t-text)]"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  )
}

function Tiles({ tall }: { tall: boolean }) {
  return (
    <div aria-hidden className="mt-4 grid grid-cols-3 gap-[3px]">
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className={`block bg-[var(--t-soft)] ${tall ? 'aspect-[3/4]' : 'aspect-square'}`} />
      ))}
    </div>
  )
}

function Stats({ stats, center }: { stats: NonNullable<Profile['stats']>; center?: boolean }) {
  return (
    <dl className={`m-0 flex gap-4 ${center ? 'justify-center' : 'justify-around'}`}>
      {stats.map((s, i) => (
        <div key={i} className="flex min-w-0 flex-col-reverse items-center text-center">
          <dt className="text-[11.5px] leading-[1.3] text-[var(--t-muted)]">{s.label}</dt>
          <dd className="m-0 text-[14.5px] leading-[1.3] font-bold">{s.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Highlights({ items }: { items: readonly string[] }) {
  return (
    <ul className="m-0 mt-4 flex list-none gap-3 overflow-hidden p-0">
      {items.map((h, i) => (
        <li key={i} className="flex w-[54px] flex-none flex-col items-center gap-1">
          <span aria-hidden className="block size-[42px] rounded-full border border-solid border-[var(--t-hair2)]" />
          <span className="w-full truncate text-center text-[10.5px] text-[var(--t-muted)]">{h}</span>
        </li>
      ))}
    </ul>
  )
}

export function ProfileBlock({ block }: { block: Profile }) {
  const bio = (
    <p className="m-0 mt-2 text-[13px] leading-[1.45]">
      {block.bio.map((l, i) => (
        <span key={i} className="block">
          {l}
        </span>
      ))}
      {block.link ? <span className="block font-semibold text-[var(--t-accent-ink)]">{block.link}</span> : null}
    </p>
  )
  const label = PLATFORM_LABEL[block.platform]
  return (
    <Figure title={block.title} label={`An example ${label} profile, made up to show the layout.`}>
      <div className="flex flex-col items-center gap-5 @2xl:flex-row @2xl:items-start">
        <div className="box-border w-full max-w-[310px] flex-none rounded-[34px] border border-solid border-[var(--t-hair2)] bg-[var(--t-glass-bg)] p-[10px]">
          <div className="overflow-hidden rounded-[26px] border border-solid border-[var(--t-hair)] px-4 pt-3 pb-4">
            <div className="mb-3 flex items-center justify-between text-[11.5px] font-semibold text-[var(--t-muted)]">
              <span>{label} profile</span>
              <span className="rounded-pill border border-solid border-[var(--t-hair2)] px-2 py-[1px] text-[var(--t-text)]">
                Example
              </span>
            </div>
            {block.platform === 'instagram' ? (
              <>
                <div className="flex items-center gap-4">
                  <Avatar name={block.name} size={64} />
                  <div className="min-w-0 flex-1">
                    <p className="m-0 mb-2 truncate text-[13px] font-semibold">{block.handle}</p>
                    {block.stats ? <Stats stats={block.stats} /> : null}
                  </div>
                </div>
                <p className="m-0 mt-3 text-[13.5px] font-bold">{block.name}</p>
                {bio}
                {block.highlights ? <Highlights items={block.highlights} /> : null}
                <Tiles tall={false} />
              </>
            ) : block.platform === 'tiktok' ? (
              <div className="flex flex-col items-center text-center">
                <Avatar name={block.name} size={72} />
                <p className="m-0 mt-2 text-[14px] font-bold">{block.name}</p>
                <p className="m-0 mb-3 text-[12.5px] text-[var(--t-muted)]">@{block.handle}</p>
                {block.stats ? <Stats stats={block.stats} center /> : null}
                <span aria-hidden className="mt-3 block h-7 w-[60%] rounded-[8px] bg-[var(--t-soft)]" />
                <div className="w-full">{bio}</div>
                {block.highlights ? (
                  <p className="m-0 mt-2 text-[12px] text-[var(--t-muted)]">{block.highlights.join(' · ')}</p>
                ) : null}
                <div className="w-full">
                  <Tiles tall />
                </div>
              </div>
            ) : (
              <>
                <span aria-hidden className="-mx-4 -mt-1 block h-16 bg-[var(--t-soft)]" />
                <div className="-mt-8">
                  <Avatar name={block.name} size={64} />
                </div>
                <p className="m-0 mt-2 text-[15px] font-bold">{block.name}</p>
                <p className="m-0 text-[12px] text-[var(--t-muted)]">{block.handle}</p>
                {bio}
                {block.stats ? (
                  <p className="m-0 mt-2 text-[12px] font-semibold text-[var(--t-muted)]">
                    {block.stats.map((s) => `${s.value} ${s.label}`).join(' · ')}
                  </p>
                ) : null}
                {block.highlights ? (
                  <div className="mt-4">
                    <p className="m-0 mb-2 text-[12.5px] font-bold">Featured</p>
                    <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
                      {block.highlights.map((h, i) => (
                        <li
                          key={i}
                          className="rounded-[10px] border border-solid border-[var(--t-hair)] px-2 py-3 text-[11.5px] leading-[1.35]"
                        >
                          {h}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
        {block.callout ? (
          <p className="m-0 max-w-[310px] border-0 border-l-2 border-solid border-[var(--t-accent-ink)] pl-3 text-[14.5px] leading-[1.55] @2xl:mt-12 @2xl:max-w-none">
            {block.callout}
          </p>
        ) : null}
      </div>
    </Figure>
  )
}

/** Script parts keep one colour each everywhere: hook in the accent, body in the hairline, the call to action in full ink. */
export const PART: Record<ScriptLine['part'], { label: string; colour: string }> = {
  hook: { label: 'Hook', colour: 'var(--t-accent-ink)' },
  body: { label: 'Body', colour: 'var(--t-hair2)' },
  cta: { label: 'Call to action', colour: 'var(--t-text)' },
}

const SUB_LABEL = { visual: 'On screen', onScreen: 'Text on screen' } as const

const Note = ({ text }: { text: string }) => (
  <span className="mt-1 block text-[13.5px] leading-[1.5] text-[var(--t-muted)]">
    <span className="font-semibold">Note: </span>
    {text}
  </span>
)

export function ScriptBlock({ block }: { block: Script }) {
  const groups: { part: ScriptLine['part']; lines: ScriptLine[] }[] = []
  for (const l of block.lines) {
    const last = groups[groups.length - 1]
    if (last && last.part === l.part) last.lines.push(l)
    else groups.push({ part: l.part, lines: [l] })
  }
  return (
    <Figure title={block.title} note={block.caption} label="A script in three parts: hook, body and call to action.">
      <div className="flex flex-col gap-5">
        {groups.map((g, i) => (
          <section key={i} aria-label={PART[g.part].label}>
            <p
              className="m-0 mb-2 text-[12.5px] font-bold"
              style={{ color: g.part === 'body' ? 'var(--t-muted)' : PART[g.part].colour }}
            >
              {PART[g.part].label}
            </p>
            <div
              className="flex flex-col gap-3 border-0 border-l-[3px] border-solid pl-4"
              style={{ borderColor: PART[g.part].colour }}
            >
              {g.lines.map((l, j) => (
                <p key={j} className="m-0 text-[16px] leading-[1.55]">
                  {l.text}
                  {l.note ? <Note text={l.note} /> : null}
                  {l.subs?.map((s, k) => (
                    <span key={k} className="mt-1 block text-[14px] leading-[1.5] text-[var(--t-muted)]">
                      <span className="font-semibold text-[var(--t-text)]">{SUB_LABEL[s.kind]}: </span>
                      {s.text}
                      {s.note ? <Note text={s.note} /> : null}
                    </span>
                  ))}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Figure>
  )
}

/** A nice top for the bar scale: 1, 2 or 5 times a power of ten, at or above the highest bar. */
function niceMax(v: number) {
  const p = 10 ** Math.floor(Math.log10(v))
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= v) ?? v
}

const fmt = (v: number) => (Number.isInteger(v) ? v.toLocaleString('en-US') : String(v))

export function ChartBlock({ block }: { block: Chart }) {
  const n = block.points.length
  const retention = block.shape === 'retention'
  const max = retention ? 100 : niceMax(Math.max(...block.points))
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max)
  const x = (i: number) => (retention ? (n === 1 ? 50 : (i / (n - 1)) * 100) : ((i + 0.5) / n) * 100)
  const y = (v: number) => 100 - (v / max) * 100
  const mark = block.mark
  const summary = block.labels.map((l, i) => `${l}: ${fmt(block.points[i]!)}${retention ? '%' : ''}`).join(', ')
  return (
    <Figure
      title={block.title}
      note={block.note}
      label={`${retention ? 'A retention chart, the share of viewers still watching over time' : 'A bar chart'}. Example numbers: ${summary}.`}
    >
      <div className="relative">
        <span className="absolute -top-1 right-0 rounded-pill border border-solid border-[var(--t-hair2)] px-2 py-[2px] text-[11.5px] font-semibold">
          Example numbers
        </span>
        {retention ? (
          <p aria-hidden className="m-0 mb-2 text-[12px] font-semibold text-[var(--t-muted)]">
            Viewers still watching
          </p>
        ) : (
          <p aria-hidden className="m-0 mb-2 h-[18px]" />
        )}
        <div aria-hidden className="relative ml-[38px] h-[190px] @xl:h-[230px]">
          {ticks.map((t) => (
            <div
              key={t}
              className="absolute right-0 left-0 border-0 border-t border-solid border-[var(--t-hair)]"
              style={{ top: `${y(t)}%` }}
            >
              <span className="absolute -left-[38px] -translate-y-1/2 text-[11px] text-[var(--t-muted)] tabular-nums">
                {fmt(t)}
                {retention ? '%' : ''}
              </span>
            </div>
          ))}
          {mark ? (
            <div
              className="absolute top-0 bottom-0 border-0 border-l border-dashed border-[var(--t-accent-ink)]"
              style={{ left: `${x(mark.index)}%` }}
            />
          ) : null}
          {retention ? (
            <>
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full overflow-visible"
              >
                <polyline
                  points={block.points.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
                  fill="none"
                  stroke="var(--t-text)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {block.points.map((v, i) => (
                <span
                  key={i}
                  className="absolute block -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{
                    left: `${x(i)}%`,
                    top: `${y(v)}%`,
                    width: mark?.index === i ? 11 : 5,
                    height: mark?.index === i ? 11 : 5,
                    background: mark?.index === i ? ACCENT : 'var(--t-text)',
                  }}
                />
              ))}
            </>
          ) : (
            <div className="absolute inset-0 flex items-end">
              {block.points.map((v, i) => (
                <div key={i} className="relative flex h-full min-w-0 flex-1 items-end justify-center px-[6px]">
                  <div
                    className="relative w-full max-w-[44px] rounded-t-[4px]"
                    style={{ height: `${(v / max) * 100}%`, background: mark?.index === i ? ACCENT : 'var(--t-hair2)' }}
                  >
                    <span className="absolute -top-[18px] left-1/2 -translate-x-1/2 text-[11px] font-semibold whitespace-nowrap tabular-nums">
                      {fmt(v)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
          {mark && retention ? (
            <span
              className="absolute -translate-x-1/2 -translate-y-[170%] rounded-[6px] bg-[var(--t-pop)] px-[6px] text-[11.5px] font-bold whitespace-nowrap text-[var(--t-accent-ink)]"
              style={{
                left: `clamp(24px, ${x(mark.index)}%, calc(100% - 24px))`,
                top: `${y(block.points[mark.index]!)}%`,
              }}
            >
              {fmt(block.points[mark.index]!)}%
            </span>
          ) : null}
        </div>
        <div aria-hidden className="relative ml-[38px] h-[22px]">
          {block.labels.map((l, i) => (
            <span
              key={i}
              className={`absolute top-[6px] text-center text-[11px] leading-none whitespace-nowrap ${mark?.index === i ? 'font-bold text-[var(--t-accent-ink)]' : 'text-[var(--t-muted)]'}`}
              // The end labels of a line chart sit inside the plot, so nothing reaches past the edge.
              style={{
                left: `${x(i)}%`,
                transform: `translateX(${retention && i === 0 ? '-20%' : retention && i === n - 1 ? '-85%' : '-50%'})`,
              }}
            >
              {l}
            </span>
          ))}
        </div>
        {retention ? (
          <p aria-hidden className="m-0 mt-1 ml-[38px] text-center text-[12px] font-semibold text-[var(--t-muted)]">
            Time into the video
          </p>
        ) : null}
        {mark ? (
          <p className="m-0 mt-4 flex gap-3 text-[14.5px] leading-[1.5]">
            <span
              aria-hidden
              className="mt-[6px] block size-[9px] flex-none rounded-full"
              style={{ background: ACCENT }}
            />
            <span>
              <span className="font-semibold">At {mark.label}: </span>
              {mark.caption}
            </span>
          </p>
        ) : null}
      </div>
    </Figure>
  )
}
