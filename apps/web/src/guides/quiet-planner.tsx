'use client'
import { useState } from 'react'
import s from './guides.module.css'
import { minutesText, quietPlan } from './quiet-plan'

const FIELDS = [
  { key: 'posts', label: 'Posts you want to make in a week', start: '3' },
  { key: 'film', label: 'Minutes it takes you to film one talking video', start: '20' },
  { key: 'limit', label: 'Minutes you can talk to a camera before you are done for the day', start: '60' },
  { key: 'days', label: 'Days a month you are willing to film', start: '2' },
  { key: 'write', label: 'Minutes you need alone for one post, to write and edit it', start: '60' },
  { key: 'replies', label: 'Minutes a day you answer comments and messages, five days a week', start: '15' },
] as const

type Key = (typeof FIELDS)[number]['key']

/** Splits a month of posts into talking ones and quiet ones. Worked out in the browser; nothing is sent. */
export function QuietPlanner() {
  const [form, setForm] = useState(Object.fromEntries(FIELDS.map((f) => [f.key, f.start])) as Record<Key, string>)
  // Whole numbers only: a decimal part is dropped, so "1.5" never turns into 15.
  const num = (k: Key) =>
    Number(
      form[k]
        .replace(/\..*$/, '')
        .replace(/[^0-9]/g, '')
        .slice(0, 3),
    )
  const plan = quietPlan({
    posts: num('posts'),
    film: num('film'),
    limit: num('limit'),
    days: Math.min(num('days'), 28),
    write: num('write'),
    replies: num('replies'),
  })
  return (
    <section className={s.calc} aria-labelledby="quiet-planner">
      <h2 id="quiet-planner">How much talking does your plan need?</h2>
      <p>The numbers below are a made-up example. Replace them with your own.</p>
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
      <div className={s.calcOut} aria-live="polite" data-testid="quiet-result">
        {plan ? (
          <>
            <strong>
              {plan.camera} of {plan.total}
            </strong>
            posts in four weeks can be you talking to the camera
            <p>{plan.text}</p>
            <dl className={s.readings}>
              <div>
                <dt>
                  Posts to make in a quiet way: <b>{plan.quiet}</b>
                </dt>
              </div>
              <div>
                <dt>
                  On camera, for each week: <b>{minutesText(plan.week.camera)}</b>
                </dt>
              </div>
              <div>
                <dt>
                  Answering people, for each week: <b>{minutesText(plan.week.replies)}</b>
                </dt>
              </div>
              <div>
                <dt>
                  Working alone, for each week: <b>{minutesText(plan.week.alone)}</b>
                </dt>
              </div>
            </dl>
          </>
        ) : (
          <p>Fill in how many posts you want and how long one video takes you.</p>
        )}
      </div>
    </section>
  )
}
