'use client'
import { useState } from 'react'
import s from './guides.module.css'
import { PILLAR_EXAMPLE, planPillars, type PillarInput, WEEKS } from './pillar-check'

/** Turns three topics and the questions people ask into a four week plan. Worked out in the browser; nothing is sent. */
export function PillarPlanner() {
  const [form, setForm] = useState<PillarInput>(PILLAR_EXAMPLE)
  const setTopic = (i: number, change: Partial<PillarInput['topics'][number]>) =>
    setForm({ ...form, topics: form.topics.map((t, j) => (j === i ? { ...t, ...change } : t)) })
  const { plan, readings } = planPillars(form)
  return (
    <section className={s.calc} aria-labelledby="pillar-planner">
      <h2 id="pillar-planner">Content pillar planner</h2>
      <p>The sleep coach below is made up. Replace each line with your own.</p>
      <div className={`${s.fields} ${s.words}`}>
        <label>
          Who are your videos for?
          <textarea
            rows={2}
            maxLength={200}
            value={form.who}
            onChange={(e) => setForm({ ...form, who: e.target.value })}
          />
        </label>
        {form.topics.map((t, i) => (
          <div key={i} role="group" aria-label={`Topic ${i + 1}`} className={`${s.fields} ${s.words}`}>
            <label>
              Topic {i + 1}
              <input
                autoComplete="off"
                maxLength={60}
                value={t.name}
                onChange={(e) => setTopic(i, { name: e.target.value })}
              />
            </label>
            <label>
              Questions people ask about it, one on each line
              <textarea
                rows={7}
                maxLength={800}
                value={t.questions}
                onChange={(e) => setTopic(i, { questions: e.target.value })}
              />
            </label>
          </div>
        ))}
      </div>
      <div className={s.calcOut} aria-live="polite">
        Your first four weeks
        {plan.length ? (
          <dl className={s.readings} data-testid="pillar-plan">
            {Array.from({ length: WEEKS }, (_, w) => plan.filter((p) => p.week === w + 1)).map((posts, w) =>
              posts.length ? (
                <div key={w}>
                  <dt>Week {w + 1}</dt>
                  {posts.map((p, i) => (
                    <dd key={i}>
                      <b>{p.topic}:</b> {p.question}
                    </dd>
                  ))}
                </div>
              ) : null,
            )}
          </dl>
        ) : (
          <p>Write at least one topic with one question.</p>
        )}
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
