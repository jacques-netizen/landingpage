'use client'
import { useState } from 'react'
import { REEL_VIEWS } from './reels'
import s from './guides.module.css'

const TOP = 40000
const n = (v: number) => v.toLocaleString('en-US')

/** One bar per reel, best to worst. Pointing at a bar, or using the arrow keys, reads its number out above. */
export function ReelsChart() {
  const [at, setAt] = useState<number | null>(null)
  const last = REEL_VIEWS.length - 1
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    setAt(Math.max(0, Math.min(last, Math.floor(((e.clientX - box.left) / box.width) * REEL_VIEWS.length))))
  }
  return (
    <figure className={s.figure}>
      <figcaption>Views on 83 reels in 90 days, from best to worst</figcaption>
      <p className={s.readout} aria-live="polite">
        {at === null
          ? 'Best reel: 38,100 views. Middle reel: 1,800 views.'
          : `Reel ${at + 1} of ${REEL_VIEWS.length}: ${n(REEL_VIEWS[at]!)} views`}
      </p>
      <div className={s.plot}>
        {[10000, 20000, 30000, 40000].map((v) => (
          <div key={v} className={s.grid} style={{ bottom: `${(v / TOP) * 100}%`, height: 0 }}>
            {n(v)}
          </div>
        ))}
        <div
          className={s.bars}
          role="slider"
          tabIndex={0}
          aria-label="Reels from best to worst"
          aria-valuemin={1}
          aria-valuemax={REEL_VIEWS.length}
          aria-valuenow={(at ?? 0) + 1}
          aria-valuetext={`${n(REEL_VIEWS[at ?? 0]!)} views`}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
            if (!step) return
            e.preventDefault()
            setAt(Math.max(0, Math.min(last, (at ?? -step) + step)))
          }}
        >
          {REEL_VIEWS.map((v, i) => (
            <div key={i} className={`${s.slot} ${i === at ? s.slotOn : ''}`}>
              <div className={s.bar} style={{ height: `${(v / TOP) * 100}%` }} />
            </div>
          ))}
        </div>
      </div>
      <div className={s.axis}>
        <span>Best reel</span>
        <span>Worst reel</span>
      </div>
      <details>
        <summary>All 83 numbers</summary>
        <p className={s.numbers}>{REEL_VIEWS.map(n).join(' · ')}</p>
      </details>
    </figure>
  )
}
