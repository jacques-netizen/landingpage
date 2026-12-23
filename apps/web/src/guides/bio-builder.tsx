'use client'
import { useState } from 'react'
import { BIO_LIMIT, checkBio } from './bio-check'
import s from './guides.module.css'

const FIELDS = [
  { key: 'help', label: 'Who you help, and with what', start: 'Better sleep for new parents' },
  { key: 'proof', label: 'Why they can believe you', start: 'Children’s nurse for 12 years' },
  { key: 'step', label: 'The one thing to do next', start: 'Start with the free bedtime plan' },
] as const

type Key = (typeof FIELDS)[number]['key']

/** Builds a bio from its three parts and checks it. Worked out in the browser; nothing is sent. */
export function BioBuilder() {
  const [form, setForm] = useState<Record<Key, string>>(
    () => Object.fromEntries(FIELDS.map((f) => [f.key, f.start])) as Record<Key, string>,
  )
  const [copied, setCopied] = useState(false)
  const result = checkBio(form)
  const copy = () =>
    navigator.clipboard.writeText(result.bio).then(
      () => setCopied(true),
      () => setCopied(false),
    )
  return (
    <section className={s.calc} aria-labelledby="bio-builder">
      <h2 id="bio-builder">Bio builder</h2>
      <p>The words below are a made-up example. Replace them with your own.</p>
      <div className={`${s.fields} ${s.words}`}>
        {FIELDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <textarea
              rows={2}
              maxLength={300}
              value={form[f.key]}
              onChange={(e) => {
                setForm({ ...form, [f.key]: e.target.value })
                setCopied(false)
              }}
            />
          </label>
        ))}
      </div>
      <div className={s.calcOut}>
        <strong>{result.length}</strong>
        of {BIO_LIMIT} characters
        {result.bio ? (
          <>
            <div className={s.bio} data-testid="bio">
              {result.bio}
            </div>
            <button type="button" className={s.copy} onClick={copy}>
              {copied ? 'Copied' : 'Copy this bio'}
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
