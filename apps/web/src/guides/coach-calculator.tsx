'use client'
import { useState } from 'react'
import { coachMath } from './coach-math'
import s from './guides.module.css'

const FIELDS = [
  { key: 'price', label: 'Price of the help, in dollars', start: '2000' },
  { key: 'weeks', label: 'How many weeks it lasts', start: '12' },
  { key: 'hours', label: 'Hours a week you would put in', start: '4' },
  { key: 'hour', label: 'What an hour of your time is worth, in dollars', start: '50' },
  { key: 'client', label: 'What one new client leaves you after costs, in dollars', start: '800' },
  { key: 'now', label: 'New clients you win in a year now', start: '24' },
] as const

const n = (v: number) => v.toLocaleString('en-US')

/** How many extra clients pay back a coach and the reader's own hours. Worked out in the browser; nothing is sent. */
export function CoachCalculator() {
  const [form, setForm] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map((f) => [f.key, f.start])))
  // Whole numbers only: a decimal part is dropped, so "49.50" never turns into 4,950.
  const num = (k: string) =>
    Number(
      (form[k] ?? '')
        .replace(/\..*$/, '')
        .replace(/[^0-9]/g, '')
        .slice(0, 9),
    ) || 0
  const { text, cost } = coachMath({
    price: num('price'),
    weeks: num('weeks'),
    hours: num('hours'),
    hour: num('hour'),
    client: num('client'),
    now: num('now'),
  })
  return (
    <section className={s.calc} aria-labelledby="coach-calculator">
      <h2 id="coach-calculator">What does the help have to bring back?</h2>
      <p>The numbers below are a made-up example and not our prices. Replace them with your own.</p>
      <div className={s.fields}>
        {FIELDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <input
              inputMode="numeric"
              autoComplete="off"
              value={form[f.key]}
              onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className={s.calcOut} aria-live="polite">
        {cost ? (
          <>
            <strong>{n(cost.forAll)}</strong>
            extra {cost.forAll === 1 ? 'client pays' : 'clients pay'} back the price and your own time
          </>
        ) : null}
        <p>{text}</p>
        {cost ? (
          <dl className={s.readings}>
            <div>
              <dt>
                Your own time: <b>${n(cost.time)}</b>
              </dt>
            </div>
            <div>
              <dt>
                Price and time together: <b>${n(cost.full)}</b>
              </dt>
            </div>
            <div>
              <dt>
                Extra clients that cover the price alone: <b>{n(cost.forFee)}</b>
              </dt>
            </div>
          </dl>
        ) : null}
      </div>
    </section>
  )
}
