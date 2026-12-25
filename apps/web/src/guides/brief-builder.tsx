'use client'
import { useState } from 'react'
import { checkBrief, EXAMPLE, type BriefInput } from './brief-check'
import s from './guides.module.css'

const WORDS = [
  { key: 'goal', label: 'What is this campaign for?', rows: 3 },
  { key: 'people', label: 'Who should see it?', rows: 3 },
  { key: 'footage', label: 'Where is the footage, and which moment first?', rows: 3 },
  { key: 'must', label: 'What must every clip have? One rule on each line', rows: 5 },
  { key: 'never', label: 'What is not allowed? One rule on each line', rows: 3 },
  { key: 'label', label: 'How is the post marked as paid?', rows: 3 },
] as const

const NUMBERS = [
  { key: 'rate', label: 'Dollars per 1,000 views' },
  { key: 'minimum', label: 'Views before a clip earns' },
  { key: 'limit', label: 'Most one clip can earn, in dollars' },
  { key: 'budget', label: 'Budget for views, in dollars' },
] as const

/** Writes a clipping brief from its parts and checks it. Worked out in the browser; nothing is sent. */
export function BriefBuilder() {
  const [form, setForm] = useState<BriefInput>(EXAMPLE)
  const [copied, setCopied] = useState(false)
  const result = checkBrief(form)
  const set = (key: keyof BriefInput, value: string) => {
    setForm({ ...form, [key]: value })
    setCopied(false)
  }
  const copy = () =>
    navigator.clipboard.writeText(result.brief).then(
      () => setCopied(true),
      () => setCopied(false),
    )
  return (
    <section className={s.calc} aria-labelledby="brief-builder">
      <h2 id="brief-builder">Brief builder</h2>
      <p>The podcast below is made up. Replace each line with your own.</p>
      <div className={`${s.fields} ${s.words}`}>
        {WORDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <textarea rows={f.rows} maxLength={1500} value={form[f.key]} onChange={(e) => set(f.key, e.target.value)} />
          </label>
        ))}
      </div>
      <div className={s.fields}>
        {NUMBERS.map((f) => (
          <label key={f.key}>
            {f.label}
            <input
              inputMode="decimal"
              maxLength={12}
              value={form[f.key]}
              onChange={(e) => set(f.key, e.target.value)}
            />
          </label>
        ))}
      </div>
      <div className={s.calcOut}>
        Your brief
        {result.brief ? (
          <>
            <div className={s.bio} data-testid="brief">
              {result.brief}
            </div>
            <button type="button" className={s.copy} onClick={copy}>
              {copied ? 'Copied' : 'Copy this brief'}
            </button>
          </>
        ) : null}
        <dl className={s.readings} aria-live="polite">
          {result.readings.map((r) => (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd>{r.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
