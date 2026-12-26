'use client'
import { useState } from 'react'
import s from './guides.module.css'
import { checkHook, HOOK_EXAMPLE, hookLines, type HookInput } from './hook-check'

const FACTS = [
  { key: 'who', label: 'Who is the video for?' },
  { key: 'problem', label: 'What happens to them? Start with “your” or “you”' },
  { key: 'usual', label: 'What do they usually try? Start with a word like “putting” or “buying”' },
  { key: 'proof', label: 'What have you done that they can believe?' },
] as const

/** Turns four facts into six opening lines and reads the line someone already has. Nothing is sent. */
export function HookBuilder() {
  const [form, setForm] = useState<HookInput>(HOOK_EXAMPLE)
  const set = (key: keyof HookInput, value: string) => setForm({ ...form, [key]: value })
  const lines = hookLines(form)
  const readings = checkHook(form.own)
  return (
    <section className={s.calc} aria-labelledby="hook-builder">
      <h2 id="hook-builder">Hook builder</h2>
      <p>The sleep coach below is made up. Replace each line with your own.</p>
      <div className={`${s.fields} ${s.words}`}>
        {FACTS.map((f) => (
          <label key={f.key}>
            {f.label}
            <textarea rows={2} maxLength={200} value={form[f.key]} onChange={(e) => set(f.key, e.target.value)} />
          </label>
        ))}
      </div>
      <div className={s.calcOut} aria-live="polite">
        Your opening lines
        {lines.length ? (
          <dl className={s.readings} data-testid="hooks">
            {lines.map((l) => (
              <div key={l.kind}>
                <dt>
                  {l.kind}: <b>{l.line}</b>
                </dt>
                <dd>{l.then}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>Fill in at least one of the four facts.</p>
        )}
      </div>
      <div className={`${s.fields} ${s.words}`}>
        <label>
          Already have a first line? Check it here
          <textarea rows={2} maxLength={300} value={form.own} onChange={(e) => set('own', e.target.value)} />
        </label>
      </div>
      <div className={s.calcOut} aria-live="polite">
        <dl className={s.readings}>
          {readings.map((r) => (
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
