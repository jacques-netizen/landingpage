'use client'

import { useState, type MouseEvent } from 'react'
import { useRouter } from 'next/navigation'
import { brandsDataContent, CASE_STUDIES, MAX_STATS } from '@/designed/brands.data'
import { BrandsDesign } from '@/designed/brands'
import { brandsContent } from '@/designed/brands.content'
import { DesignedFrame } from '@/designed/frame'
import { makeCopy } from '@/designed/runtime'

// Plays or pauses the first video inside the clicked element, as the mockup does.
function toggleVideo(ev: MouseEvent<HTMLElement>) {
  const video = ev.currentTarget.querySelector('video')
  if (!video) return
  if (video.paused) void video.play()
  else video.pause()
}

/** The video id of a YouTube watch, share or embed link; null for anything else. */
function youtubeId(url: string) {
  const m =
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(url)
  return m ? m[1]! : null
}

const scrollTo = (id: string) => () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })

// The brand site, built from "Platform Mockups" (screen "For brands").
export function BrandsClient({
  overrides,
  contactEmail,
  supportHref,
  creatorHomeHref = '/',
}: {
  overrides: Record<string, string>
  contactEmail: string
  supportHref: string
  /** The creator home: the app's own address when the brand site runs on its own domain. */
  creatorHomeHref?: string
}) {
  const router = useRouter()
  const copy = makeCopy({ ...brandsContent, ...brandsDataContent }, overrides)
  const [active, setActive] = useState<string>(CASE_STUDIES[0].slug)
  const [paused, setPaused] = useState<Record<string, boolean>>({})
  const [playing, setPlaying] = useState<Record<string, boolean>>({})
  const setPlay = (key: string, on: boolean) => () => setPlaying((s) => ({ ...s, [key]: on }))

  const bookCallHref = copy('link.book-call') || `mailto:${contactEmail}`

  const cs = CASE_STUDIES.find((c) => c.slug === active) ?? CASE_STUDIES[0]
  const p = `case.${cs.slug}`
  const video = copy(`video.${cs.slug}`)
  const poster = copy(`${p}.poster`)
  const result = copy(`${p}.result`)
  const stats = Array.from({ length: MAX_STATS }, (_, i) => ({
    l: copy(`${p}.stat${i + 1}.label`),
    v: copy(`${p}.stat${i + 1}.value`),
  })).filter((s) => s.l)

  const testimonial = copy('video.kojo-testimonial')
  // The testimonial may be a YouTube link (owner request, 2026-10-15): it plays in YouTube's player
  // inside the same frame, after the mockup's poster and play button.
  const youtube = youtubeId(testimonial)

  const v = {
    authoring: false,
    goHome: () => {
      if (creatorHomeHref.startsWith('http')) window.location.href = creatorHomeHref
      else router.push(creatorHomeHref)
    },
    bookCall: () => {
      window.location.href = bookCallHref
    },
    toCaseStudies: scrollTo('case-studies'),
    toPricing: scrollTo('pricing'),
    toPrivacy: () => router.push('/legal/privacy'),
    toCreatorTerms: () => router.push('/legal/terms'),
    toBrandTerms: () => router.push('/legal/brand-terms'),
    contact: () => {
      window.location.href = `mailto:${contactEmail}`
    },
    support: () => {
      if (supportHref.startsWith('/')) router.push(supportHref)
      else window.location.href = supportHref
    },
    csTabs: CASE_STUDIES.map((c) => {
      const on = c.slug === active
      return {
        label: copy(`case.${c.slug}.tab`),
        go: () => setActive(c.slug),
        bg: on ? '#1A1510' : 'rgba(255,255,255,0.55)',
        fg: on ? '#FFFFFF' : '#1A1510',
        bd: on ? '#1A1510' : '#D8CDB9',
      }
    }),
    csActive: [
      {
        title: copy(`${p}.title`),
        objective: copy(`${p}.objective`),
        strategy: copy(`${p}.strategy`),
        stats,
        note: '',
        hasResult: !!result,
        result,
        video,
        hasVideo: !!video,
        noVideo: !video,
        hasPoster: !!poster,
        noPoster: !poster,
        poster,
        paused: !!paused[cs.slug],
        toggle: toggleVideo,
        onPlay: () => setPaused((s) => ({ ...s, [cs.slug]: false })),
        onPause: () => setPaused((s) => ({ ...s, [cs.slug]: true })),
      },
    ],
    frames: [1, 2, 3, 4].map((i) => {
      const key = `frame-${i}`
      const src = copy(`video.${key}`)
      return {
        img: `/designed/story-${i}-s.webp`,
        rot: [-2, 1.5, -1.5, 2][i - 1],
        dur: 5 + i,
        delay: -i,
        video: src,
        hasVideo: !!src,
        noVideo: !src,
        showPlay: !playing[key],
        toggle: toggleVideo,
        onPlay: setPlay(key, true),
        onPause: setPlay(key, false),
      }
    }),
    tm: {
      video: youtube ? '' : testimonial,
      youtube: youtube
        ? `https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&playsinline=1&rel=0&modestbranding=1`
        : null,
      hasVideo: !!testimonial,
      noVideo: !testimonial,
      showPlay: !playing['kojo-testimonial'],
      toggle: youtube ? setPlay('kojo-testimonial', true) : toggleVideo,
      onPlay: setPlay('kojo-testimonial', true),
      onPause: setPlay('kojo-testimonial', false),
    },
  }

  return (
    <DesignedFrame>
      <BrandsDesign v={v} copy={copy} />
    </DesignedFrame>
  )
}
