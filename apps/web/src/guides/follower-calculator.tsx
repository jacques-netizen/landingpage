'use client'
import { useState } from 'react'
import { followerMath } from './follower-math'
import s from './guides.module.css'

const FIELDS = [
  { key: 'views', label: 'Views', start: '50000' },
  { key: 'followers', label: 'New followers', start: '20' },
  { key: 'goal', label: 'Followers you want to gain', start: '1000' },
] as const

const n = (v: number) => v.toLocaleString('en-US')
const rateText = (v: number) =>
  v > 0 && v < 0.05 ? 'under 0.1' : v.toLocaleString('en-US', { maximumFractionDigits: 1 })

/** Followers per 1,000 views, and the views a goal takes. Worked out in the browser; nothing is sent. */
export function FollowerCalculator() {
  const [form, setForm] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map((f) => [f.key, f.start])))
  const num = (k: string) => Number((form[k] ?? '').replace(/[^0-9]/g, '').slice(0, 12)) || 0
  const result = followerMath({ views: num('views'), followers: num('followers'), goal: num('goal') })
  return (
    <section className={s.calc} aria-labelledby="follower-calculator">
      <h2 id="follower-calculator">Views to followers calculator</h2>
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
        {result.rate === null ? null : (
          <>
            <strong>{rateText(result.rate)}</strong>
            new followers for every 1,000 views
          </>
        )}
        <p>{result.text}</p>
        {result.rows.length ? (
          <dl className={s.readings}>
            {result.rows.map((r) => (
              <div key={r.label}>
                <dt>
                  {r.label} ({rateText(r.rate)} per 1,000): <b>about {n(r.views)} views</b>
                </dt>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  )
}
