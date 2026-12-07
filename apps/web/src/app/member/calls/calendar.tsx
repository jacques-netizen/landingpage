'use client'

import { useActionState, useState } from 'react'
import { StatusDot } from '@/components/app-ui'
import { callTimeLabel, dayKey, lengthLabel, monthGrid, monthLabel, stepMonth, utcToZoned } from '@/member/calls/time'
import { useReaderZone } from '@/member/calls/reader-zone'
import { rsvpAction, type RsvpState } from './actions'
import { glassButton, goldButton, hairTop, muted, sectionTitle } from '../campaigns/ui'

// Calls (owner, 2026-12-07): a month grid, Monday first, with the days that have a call marked, and the
// list of calls coming up below it. Times are drawn in the reader's own time zone. Not in the mockups;
// built from the member screens' serif, hairlines, gold and glass.

export type CallView = {
  id: string
  title: string
  description: string
  startsAt: string
  durationMinutes: number
  cancelled: boolean
  going: number
  mine: 'going' | 'not_going' | null
  joinUrl: string | null
  open: boolean
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** A call's time in the reader's zone ("Thu 10 Dec, 20:00 (Brussels time)"). */
export function CallTime({ iso }: { iso: string }) {
  const zone = useReaderZone()
  return <time dateTime={iso}>{callTimeLabel(new Date(iso), zone)}</time>
}

export function CallsCalendar({
  calendar,
  upcoming,
  nowIso,
}: {
  calendar: CallView[]
  upcoming: CallView[]
  nowIso: string
}) {
  const zone = useReaderZone()
  const now = new Date(nowIso)
  const today = dayKey(now, zone)
  const [y, m] = today.split('-').map(Number) as [number, number]
  const [picked, setPicked] = useState<{ year: number; month: number } | null>(null)
  const shown = picked ?? { year: y, month: m }

  const byDay = new Map<string, CallView[]>()
  for (const c of calendar) {
    const k = dayKey(new Date(c.startsAt), zone)
    byDay.set(k, [...(byDay.get(k) ?? []), c])
  }
  const listed = new Set(upcoming.map((c) => c.id))
  const step = (by: number) => setPicked(stepMonth(shown.year, shown.month, by))
  const monthHasCalls = [...byDay.keys()].some((k) =>
    k.startsWith(`${shown.year}-${String(shown.month).padStart(2, '0')}`),
  )

  return (
    <>
      <section aria-labelledby="calendar" className="mt-12 max-w-[820px]">
        <div className="flex items-center justify-between gap-4">
          <h2 id="calendar" className={sectionTitle} aria-live="polite">
            {monthLabel(shown.year, shown.month)}
          </h2>
          <div className="flex flex-none gap-2">
            <MonthButton label="Previous month" onClick={() => step(-1)}>
              ←
            </MonthButton>
            <MonthButton label="Next month" onClick={() => step(1)}>
              →
            </MonthButton>
          </div>
        </div>
        <table className="mt-6 w-full table-fixed border-collapse" aria-describedby="calendar-note">
          <thead>
            <tr>
              {WEEKDAYS.map((d) => (
                <th key={d} scope="col" className={`pb-3 text-center text-[12px] font-semibold ${muted}`}>
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {monthGrid(shown.year, shown.month).map((week, i) => (
              <tr key={i}>
                {week.map((k, j) => (
                  <td key={k ?? `e${i}-${j}`} className="p-[3px] align-top max-sm:p-[2px]">
                    {k ? (
                      <DayCell dayKey={k} today={k === today} calls={byDay.get(k) ?? []} listed={listed} zone={zone} />
                    ) : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p id="calendar-note" className={`mt-4 mb-0 text-[13px] ${muted}`}>
          {monthHasCalls ? 'Tap a marked day to see its call. ' : 'No calls this month. '}
          Times show in your own time zone.
        </p>
      </section>

      <section aria-labelledby="upcoming" className="mt-14 max-w-[820px]">
        <h2 id="upcoming" className={sectionTitle}>
          Coming up
        </h2>
        {upcoming.length === 0 ? (
          <div className={`${hairTop} mt-6 pt-6`}>
            <p className={`m-0 text-[15px] ${muted}`}>No calls are planned right now. New calls show here.</p>
          </div>
        ) : (
          <ol className="mt-6 mb-0 list-none p-0">
            {upcoming.map((c) => (
              <CallItem key={c.id} call={c} now={now} />
            ))}
          </ol>
        )}
      </section>
    </>
  )
}

function MonthButton({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-solid border-[var(--t-glass-line)] bg-[var(--t-glass-bg)] font-app text-[18px] text-[var(--t-text)] hover:text-[var(--t-accent-ink)]"
    >
      <span aria-hidden>{children}</span>
    </button>
  )
}

function DayCell({
  dayKey: k,
  today,
  calls,
  listed,
  zone,
}: {
  dayKey: string
  today: boolean
  calls: CallView[]
  listed: Set<string>
  zone: string
}) {
  const day = Number(k.slice(8))
  const target = calls.find((c) => listed.has(c.id))
  const first = calls[0]
  const base =
    'box-border flex h-[72px] flex-col items-start justify-between rounded-[12px] px-2 py-[7px] text-[14px] no-underline max-sm:h-[46px] max-sm:items-center max-sm:px-0 max-sm:py-[5px] max-sm:text-[13px]'
  const ring = today ? 'border border-solid border-[var(--t-accent-ink)]' : 'border border-solid border-transparent'
  const number = <span className={`font-semibold ${today ? 'text-[var(--t-accent-ink)]' : ''}`}>{day}</span>
  if (!first) {
    return (
      <div className={`${base} ${ring} ${muted}`}>
        {number}
        {today ? <span className="sr-only">Today</span> : null}
      </div>
    )
  }
  const time = utcToZoned(new Date(first.startsAt), zone).time
  const mark = (
    <>
      {number}
      <span className="flex items-center gap-[6px]">
        <span
          aria-hidden
          className="size-[7px] flex-none rounded-full"
          style={{ background: target ? 'var(--t-accent-ink)' : 'var(--t-muted)' }}
        />
        <span className="text-[12px] font-semibold max-sm:sr-only">
          {time}
          {calls.length > 1 ? ` +${calls.length - 1}` : ''}
        </span>
      </span>
    </>
  )
  const name = `${calls.map((c) => c.title).join(', ')}${today ? ', today' : ''}`
  if (!target) {
    return (
      <div className={`${base} ${ring} ${muted}`} title={name}>
        {mark}
        <span className="sr-only">{`, ${name}, over`}</span>
      </div>
    )
  }
  return (
    <a
      href={`#call-${target.id}`}
      aria-label={`${callTimeLabel(new Date(target.startsAt), zone)}: ${name}`}
      className={`${base} ${ring} bg-[rgba(216,197,143,0.16)] text-[var(--t-text)] hover:bg-[rgba(216,197,143,0.26)] hover:text-[var(--t-text)]`}
    >
      {mark}
    </a>
  )
}

function CallItem({ call, now }: { call: CallView; now: Date }) {
  const [state, action, pending] = useActionState<RsvpState, FormData>(rsvpAction, {})
  const start = new Date(call.startsAt)
  const live = !call.cancelled && start <= now
  return (
    <li
      id={`call-${call.id}`}
      className={`${hairTop} scroll-mt-6 py-7 transition-[padding] last:border-b target:pl-4 target:shadow-[inset_2px_0_0_var(--t-accent-ink)] max-sm:py-6`}
    >
      <p className={`m-0 text-[13px] ${muted}`}>
        <CallTime iso={call.startsAt} />
      </p>
      <h3
        className={`mt-2 mb-0 font-serif text-[28px] leading-[1.15] font-normal break-words max-sm:text-[24px] ${call.cancelled ? 'line-through decoration-1' : ''}`}
      >
        {call.title}
      </h3>
      <p className={`mt-2 mb-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] ${muted}`}>
        {call.cancelled ? <StatusDot tone="bad">Cancelled</StatusDot> : null}
        {live ? <StatusDot tone="good">Happening now</StatusDot> : null}
        <span>{lengthLabel(call.durationMinutes)}</span>
        {!call.cancelled && call.going > 0 ? <span>{call.going} joining</span> : null}
      </p>
      {call.description && !call.cancelled ? (
        <p className="mt-4 mb-0 max-w-[620px] text-[15px] leading-[1.6] whitespace-pre-line">{call.description}</p>
      ) : null}

      {call.cancelled ? (
        <p className={`mt-4 mb-0 text-[15px] ${muted}`}>This call was cancelled.</p>
      ) : (
        <div className="mt-5">
          {call.mine ? (
            <p className="m-0 mb-3 text-[14px] font-semibold">
              {call.mine === 'going' ? 'You are joining.' : 'You said you cannot make it.'}
            </p>
          ) : null}
          {call.open ? (
            <form action={action} className="flex flex-wrap gap-3">
              <input type="hidden" name="id" value={call.id} />
              <RsvpButton value="going" chosen={call.mine === 'going'} pending={pending}>
                I&apos;m joining
              </RsvpButton>
              <RsvpButton value="not_going" chosen={call.mine === 'not_going'} pending={pending}>
                Can&apos;t make it
              </RsvpButton>
            </form>
          ) : (
            <p className={`m-0 text-[14px] ${muted}`}>The call has started, so answers are closed.</p>
          )}
          {state.error ? (
            <p role="alert" className="mt-3 mb-0 text-[13px] text-bad">
              {state.error}
            </p>
          ) : null}
          <p role="status" className="sr-only">
            {state.ok ?? ''}
          </p>
          {call.mine === 'going' ? (
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              {call.joinUrl ? (
                <a href={call.joinUrl} target="_blank" rel="noopener noreferrer" className={goldButton}>
                  Join the call <span aria-hidden>→</span>
                </a>
              ) : (
                <span className={`text-[14px] ${muted}`}>The join link shows here once the team adds it.</span>
              )}
              <a
                href={`/member/calls/${call.id}/ics`}
                download
                className="text-[14px] font-semibold text-[var(--t-text)] underline-offset-4 hover:underline"
              >
                Add to my calendar
              </a>
            </div>
          ) : null}
        </div>
      )}
    </li>
  )
}

function RsvpButton({
  value,
  chosen,
  pending,
  children,
}: {
  value: 'going' | 'not_going'
  chosen: boolean
  pending: boolean
  children: React.ReactNode
}) {
  const cls = chosen
    ? `${glassButton} cursor-pointer`
    : value === 'going'
      ? `${goldButton} cursor-pointer border-0`
      : `${glassButton} cursor-pointer`
  return (
    <button
      type="submit"
      name="status"
      value={value}
      aria-pressed={chosen}
      disabled={pending}
      className={`${cls} font-app disabled:cursor-wait disabled:opacity-70`}
      style={chosen ? { borderColor: 'var(--t-accent-ink)', color: 'var(--t-accent-ink)' } : undefined}
    >
      {chosen ? <span aria-hidden>✓</span> : null}
      {children}
    </button>
  )
}
