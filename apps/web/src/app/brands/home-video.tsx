'use client'
import { useState } from 'react'
import s from './home.module.css'

/** A client's own words. The picture is ours; YouTube loads only when someone presses play. */
export function HomeVideo({ id, title, label }: { id: string; title: string; label: string }) {
  const [on, setOn] = useState(false)
  if (on)
    return (
      <div className={s.video}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
    )
  return (
    <button type="button" className={s.video} onClick={() => setOn(true)} aria-label={`Play: ${title}`}>
      <img
        src="/home/kojo-blak.webp"
        srcSet="/home/kojo-blak-720.webp 720w, /home/kojo-blak.webp 1140w"
        sizes="(max-width: 900px) 100vw, 640px"
        width={1140}
        height={641}
        alt="Our founder shakes hands with Kojo Blak on a balcony above green hills"
        fetchPriority="high"
      />
      <span className={s.play} aria-hidden>
        <svg width="12" height="14" viewBox="0 0 12 14">
          <path d="M1 1v12l10-6z" fill="currentColor" />
        </svg>
        {label}
      </span>
    </button>
  )
}
