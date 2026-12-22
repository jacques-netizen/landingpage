'use client'
import { useState } from 'react'
import s from './guides.module.css'

/** A YouTube video that loads only when someone presses play. */
export function Video({ id, title }: { id: string; title: string }) {
  const [on, setOn] = useState(false)
  return (
    <>
      {on ? (
        <div className={s.video}>
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
      ) : (
        <button type="button" className={s.video} onClick={() => setOn(true)} aria-label={`Play: ${title}`}>
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
          <span className={s.play} aria-hidden>
            <svg width="24" height="26" viewBox="0 0 24 26">
              <path d="M2 1.5v23l20-11.5z" fill="#f4f1ea" />
            </svg>
          </span>
        </button>
      )}
      <p className={s.videoTitle}>{title}</p>
    </>
  )
}
