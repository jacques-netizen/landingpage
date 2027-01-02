'use client'
import { useState } from 'react'
import s from './guides.module.css'
import { pace, PACE_EXAMPLE } from './pace-math'

const FIELDS = [
  { key: 'posts', label: 'Posts you counted' },
  { key: 'big', label: 'How many had at least five times the views of your middle post' },
  { key: 'week', label: 'Posts you make in a week' },
] as const
type Key = (typeof FIELDS)[number]['key']

/** Weeks until one post stands out, from the reader's own count. Worked out in the browser; nothing is sent. */
export function PaceCalculator() {
  const [form, setForm] = useState(
    Object.fromEntries(FIELDS.map((f) => [f.key, `${PACE_EXAMPLE[f.key]}`])) as Record<Key, string>,
  )
  // Whole numbers only: a decimal part is dropped, so "1.5" never turns into 15.
  const num = (k: Key) =>
    Number(
      form[k]
        .replace(/\..*$/, '')
        .replace(/[^0-9]/g, '')
        .slice(0, 4),
    )
  const result = pace({ posts: num('posts'), big: num('big'), week: Math.min(num('week'), 100) })
  return (
    <section className={s.calc} aria-labelledby="pace-calculator">
      <h2 id="pace-calculator">How many weeks until one post stands out?</h2>
      <p>The numbers below are our founder’s own reels. Replace them with yours.</p>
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
      <div className={s.calcOut} aria-live="polite" data-testid="pace-result">
        {'problem' in result ? (
          <p>{result.problem}</p>
        ) : (
          <>
            <strong>{result.headline}</strong>
            {result.after}
            <dl className={s.readings}>
              {result.readings.map((r) => (
                <div key={r.label}>
                  <dt>{r.label}</dt>
                  <dd>{r.text}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
    </section>
  )
}
