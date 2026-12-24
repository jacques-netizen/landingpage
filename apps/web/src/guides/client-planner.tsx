'use client'
import { useState } from 'react'
import { clientMath } from './client-math'
import s from './guides.module.css'

const FIELDS = [
  { key: 'views', label: 'Views in a month', start: '40000' },
  { key: 'asked', label: 'People who asked about your offer', start: '20' },
  { key: 'calls', label: 'Calls you had with them', start: '8' },
  { key: 'clients', label: 'New clients', start: '2' },
  { key: 'goal', label: 'Clients you want in a month', start: '4' },
] as const

const n = (v: number) => v.toLocaleString('en-US')

/** From the clients someone wants back to calls, enquiries and views. Worked out in the browser; nothing is sent. */
export function ClientPlanner() {
  const [form, setForm] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map((f) => [f.key, f.start])))
  const num = (k: string) => Number((form[k] ?? '').replace(/[^0-9]/g, '').slice(0, 12)) || 0
  const { text, need, range } = clientMath({
    views: num('views'),
    asked: num('asked'),
    calls: num('calls'),
    clients: num('clients'),
    goal: num('goal'),
  })
  return (
    <section className={s.calc} aria-labelledby="client-planner">
      <h2 id="client-planner">Client planner</h2>
      <p>The numbers below are a made-up example. Replace them with your own from the last month.</p>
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
        {need ? (
          <>
            <strong>{n(need.views)}</strong>
            views a month for your goal, if nothing else changes
          </>
        ) : null}
        <p>{text}</p>
        {need && range ? (
          <dl className={s.readings}>
            <div>
              <dt>
                People who ask: <b>{n(need.asked)}</b>
              </dt>
            </div>
            <div>
              <dt>
                Calls: <b>{n(need.calls)}</b>
              </dt>
            </div>
            <div>
              <dt>
                With one client more from the same views: <b>about {n(range.more)} views</b>
              </dt>
            </div>
            {range.fewer ? (
              <div>
                <dt>
                  With one client fewer from the same views: <b>about {n(range.fewer)} views</b>
                </dt>
              </div>
            ) : null}
          </dl>
        ) : null}
      </div>
    </section>
  )
}
