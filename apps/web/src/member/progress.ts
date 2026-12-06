// Pure helpers for the member home: overall progress through the modules, the next lesson to open, and
// the plain words for a campaign request's status. No server imports, so they are easy to test.

export type ModuleOutline = {
  slug: string
  title: string
  summary: string
  lessons: { slug: string; title: string; summary: string }[]
}

export type ProgressSummary = {
  totalLessons: number
  doneLessons: number
  modulesDone: number
  totalModules: number
  /** The first lesson not yet done, in module and lesson order; null when every lesson is done. */
  next: { moduleSlug: string; moduleTitle: string; lessonSlug: string; lessonTitle: string; href: string } | null
  /** True when the member has not finished any lesson yet. */
  fresh: boolean
}

/** `done` holds lesson keys "module/lesson". Modules are expected in their order. */
export function progressSummary(modules: readonly ModuleOutline[], done: ReadonlySet<string>): ProgressSummary {
  let totalLessons = 0
  let doneLessons = 0
  let modulesDone = 0
  let next: ProgressSummary['next'] = null
  for (const m of modules) {
    let all = m.lessons.length > 0
    for (const l of m.lessons) {
      totalLessons++
      if (done.has(`${m.slug}/${l.slug}`)) doneLessons++
      else {
        all = false
        next ??= {
          moduleSlug: m.slug,
          moduleTitle: m.title,
          lessonSlug: l.slug,
          lessonTitle: l.title,
          href: `/member/modules/${m.slug}/${l.slug}`,
        }
      }
    }
    if (all) modulesDone++
  }
  return { totalLessons, doneLessons, modulesDone, totalModules: modules.length, next, fresh: doneLessons === 0 }
}

import { statusLabel, type Tone } from './campaign-requests'

export type { Tone }

/** A member campaign request's status in plain words: the same labels as the campaign pages. */
export function requestStatus(status: string): { label: string; tone: Tone } {
  return statusLabel(status)
}

/**
 * Where to send someone after they sign in or join: only a path inside the member area is kept.
 * Anything else (another site, another part of the app, an odd value) becomes /member.
 */
export function memberNext(next: string | null | undefined): string {
  if (typeof next !== 'string') return '/member'
  if (next.length > 300) return '/member'
  if (!/^\/member(\/[A-Za-z0-9\-_/]*)?$/.test(next)) return '/member'
  if (next.includes('//') || next.includes('..')) return '/member'
  return next
}

/** Whole cents as a dollar label: $50, $5,000, $50.50. Cents must be a whole number. */
export function priceLabel(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new Error('Cents must be a whole number')
  const dollars = Math.trunc(cents / 100).toLocaleString('en-US')
  const rest = cents % 100
  return rest === 0 ? `$${dollars}` : `$${dollars}.${String(rest).padStart(2, '0')}`
}

/** "20", "12.5%" or "12.05" as basis points (2000, 1250, 1205). Null when it is not 0 to 100 with at most two decimals. */
export function percentToBps(input: string): number | null {
  const m = /^(\d{1,3})(?:\.(\d{1,2}))?%?$/.exec(input.trim())
  if (!m) return null
  const bps = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || '0')
  return bps <= 10000 ? bps : null
}

/** Basis points as a percent without a sign: 2000 is "20", 1250 is "12.5". */
export function bpsToPercent(bps: number): string {
  const whole = Math.trunc(bps / 100)
  const rest = bps % 100
  if (rest === 0) return String(whole)
  return `${whole}.${String(rest).padStart(2, '0').replace(/0$/, '')}`
}
