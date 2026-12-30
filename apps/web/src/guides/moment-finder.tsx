'use client'
import { useMemo, useState } from 'react'
import s from './guides.module.css'
import { findMoments, MOMENT_EXAMPLE } from './moment-check'

/** Finds passages in a pasted transcript that can stand alone. Nothing is sent. */
export function MomentFinder() {
  const [raw, setRaw] = useState(MOMENT_EXAMPLE)
  const found = useMemo(() => findMoments(raw), [raw])
  return (
    <section className={s.calc} aria-labelledby="moment-finder">
      <h2 id="moment-finder">Moment finder</h2>
      <p>The conversation below is made up. Replace it with the transcript of your own episode.</p>
      <div className={`${s.fields} ${s.words}`}>
        <label>
          Your transcript, with or without times and names
          <textarea rows={9} maxLength={300000} value={raw} onChange={(e) => setRaw(e.target.value)} />
        </label>
      </div>
      <div className={s.calcOut} aria-live="polite">
        {found.words
          ? `${found.words.toLocaleString('en-US')} words, about ${found.minutes} ${found.minutes === 1 ? 'minute' : 'minutes'} of talking`
          : 'Paste a transcript to start.'}
        {found.problem ? <p>{found.problem}</p> : null}
        {found.moments.length ? (
          <dl className={s.readings} data-testid="moments">
            {found.moments.map((m) => (
              <div key={m.text}>
                <dt>
                  {m.at ? `${m.at}, about` : 'About'} {m.seconds} seconds: <b>{m.first}</b>
                </dt>
                <dd>
                  {m.good.join(' ')}
                  {m.check.length ? <> Check this: {m.check.join(' ')}</> : null}
                  <details>
                    <summary>Read the whole passage</summary>
                    {m.text}
                  </details>
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      <p>
        The finder reads words only. It does not hear a laugh or see a face, and it cannot tell you how many views a
        clip will get. The order shows how many of the checks a passage meets.
      </p>
    </section>
  )
}
