'use client'
import { useState } from 'react'
import s from './guides.module.css'
import { compareInsights, INSIGHT_EXAMPLE, type Insights } from './insight-check'

const ROWS = [
  { key: 'length', label: 'length in seconds', max: 3600 },
  { key: 'average', label: 'average watch time in seconds', max: 3600 },
  { key: 'skip', label: 'skip rate in percent', max: 100 },
] as const
const REELS = ['First reel', 'Second reel'] as const

type Form = Record<keyof Insights, string>

/** Reads "8.5", "8,5 s" and "55%" as numbers. */
const num = (text: string) => Number(/\d+(?:[.,]\d+)?/.exec(text)?.[0].replace(',', '.') ?? 0)
const read = (f: Form): Insights => {
  const get = (i: 0 | 1 | 2) => Math.min(num(f[ROWS[i].key]), ROWS[i].max)
  return { length: get(0), average: get(1), skip: get(2) }
}

/** Compares two reels and tells the opening from the middle. Worked out in the browser; nothing is sent. */
export function InsightReader() {
  const [forms, setForms] = useState(
    INSIGHT_EXAMPLE.map((r) => ({ length: `${r.length}`, average: `${r.average}`, skip: `${r.skip}` })) as [Form, Form],
  )
  const result = compareInsights(read(forms[0]), read(forms[1]))
  return (
    <section className={s.calc} aria-labelledby="insight-reader">
      <h2 id="insight-reader">Opening or middle? Compare two of your reels</h2>
      <p>The numbers below are a made-up example. Replace them with two of your own reels of about the same length.</p>
      <div className={s.fields}>
        {ROWS.flatMap((row) =>
          REELS.map((reel, i) => (
            <label key={reel + row.key}>
              {reel}: {row.label}
              <input
                inputMode="decimal"
                autoComplete="off"
                maxLength={8}
                value={forms[i]![row.key]}
                onChange={(e) =>
                  setForms(forms.map((f, j) => (i === j ? { ...f, [row.key]: e.target.value } : f)) as [Form, Form])
                }
              />
            </label>
          )),
        )}
      </div>
      <div className={s.calcOut} aria-live="polite" data-testid="insight-result">
        {'problem' in result ? (
          <p>{result.problem}</p>
        ) : (
          <>
            <strong>{result.stay.map((v) => `${Math.round(v)}%`).join(' and ')}</strong>
            of the views go on after the first three seconds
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
