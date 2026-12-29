'use client'
import { useState } from 'react'
import s from './guides.module.css'
import { checkStuck, readViews, STALLED_BELOW, STUCK_EXAMPLE } from './stuck-check'

/** Tells bad luck from a pattern in the last reels of a page. Worked out in the browser; nothing is sent. */
export function StuckChecker() {
  const [text, setText] = useState(STUCK_EXAMPLE)
  const views = readViews(text)
  const result = checkStuck(views)
  return (
    <section className={s.calc} aria-labelledby="stuck-checker">
      <h2 id="stuck-checker">Is it luck or a pattern?</h2>
      <p>The ten numbers below are made up. Replace them with the views of your own last ten reels.</p>
      <div className={`${s.fields} ${s.words}`}>
        <label>
          Views of each reel, with a space or a new line between them
          <textarea rows={3} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      </div>
      <div className={s.calcOut} aria-live="polite" data-testid="stuck-result">
        {result ? (
          <>
            <strong>
              {result.stalled} of {result.total}
            </strong>
            stayed under {STALLED_BELOW} views
            <dl className={s.readings}>
              {result.readings.map((r) => (
                <div key={r.label}>
                  <dt>{r.label}</dt>
                  <dd>{r.text}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p>
            We can read {views.length} {views.length === 1 ? 'number' : 'numbers'}. Fill in at least five.
          </p>
        )}
      </div>
    </section>
  )
}
