'use client'
import { useState } from 'react'
import { checkReel } from './check-reel'
import s from './guides.module.css'

const FIELDS = [
  { key: 'views', label: 'Views', start: '1800' },
  { key: 'likes', label: 'Likes', start: '20' },
  { key: 'shares', label: 'Shares', start: '2' },
  { key: 'follows', label: 'New followers', start: '1' },
] as const

/** Compares one reel with the 83 reels in reels.ts. Everything is worked out in the browser; nothing is sent. */
export function ReelChecker() {
  const [form, setForm] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map((f) => [f.key, f.start])))
  const num = (k: string) => Math.max(0, Number((form[k] ?? '').replace(/[^0-9]/g, '')) || 0)
  const result = checkReel({ views: num('views'), likes: num('likes'), shares: num('shares'), follows: num('follows') })
  return (
    <section className={s.calc} aria-labelledby="reel-checker">
      <h2 id="reel-checker">Check your reel</h2>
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
        {result ? (
          <>
            <strong>Better than {result.beaten} of 83</strong>
            real reels, counted by views
            <dl className={s.readings}>
              {result.readings.map((r) => (
                <div key={r.label}>
                  <dt>
                    {r.label} <b>{r.value}</b>
                  </dt>
                  <dd>{r.text}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p>Fill in the number of views first.</p>
        )}
      </div>
    </section>
  )
}
