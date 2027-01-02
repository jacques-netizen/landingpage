import { REEL_VIEWS } from './reels'

/** A big post has at least this many times the views of the middle one. On the founder's account that is 9,000 views. */
export const BIG = 5
const FEWEST = 10
/** Wilson interval, 95 of 100 times. */
const Z = 1.96

const MIDDLE = [...REEL_VIEWS].sort((a, b) => a - b)[REEL_VIEWS.length >> 1]!
/** The founder's own count: 83 reels, 3 of them big. */
export const PACE_EXAMPLE = {
  posts: REEL_VIEWS.length,
  big: REEL_VIEWS.filter((v) => v >= BIG * MIDDLE).length,
  week: 3,
}

export type PaceInput = { posts: number; big: number; week: number }
export type PaceReading = { label: string; text: string }
export type PaceResult = { headline: string; after: string; readings: PaceReading[] } | { problem: string }

/** The lowest and highest share of big posts that fits a count of `big` in `posts`. */
export function shareRange(big: number, posts: number): [number, number] {
  const p = big / posts
  const mid = p + (Z * Z) / (2 * posts)
  const half = Z * Math.sqrt((p * (1 - p)) / posts + (Z * Z) / (4 * posts * posts))
  const all = 1 + (Z * Z) / posts
  return [big ? Math.max(0, (mid - half) / all) : 0, Math.min(1, (mid + half) / all)]
}

/** Posts until the chance of at least one big one reaches `chance`, when each post has the same `share`. */
export const postsFor = (chance: number, share: number) =>
  Math.max(1, Math.ceil(Math.log(1 - chance) / Math.log(1 - share)))

/** Chance of at least one big post in `n`. */
export const chanceIn = (n: number, share: number) => 1 - (1 - share) ** n

const show = (v: number) => v.toLocaleString('en-US')
const weeks = (posts: number, week: number) => {
  const n = Math.ceil(posts / week)
  return `${show(n)} ${n === 1 ? 'week' : 'weeks'}`
}
/** "4 in 100", or "0.8 in 100" for rare ones. */
const inHundred = (share: number) =>
  `${(100 * share).toLocaleString('en-US', { maximumFractionDigits: share < 0.0995 ? 1 : 0 })} in 100`

/** How long it takes until one post stands out, from the reader's own count and pace. */
export function pace({ posts, big, week }: PaceInput): PaceResult {
  if (!posts || !week) return { problem: 'Fill in how many posts you counted and how many you make in a week.' }
  if (posts < FEWEST) return { problem: `Count at least ${FEWEST} posts. With fewer, the answer is a guess.` }
  if (2 * big > posts)
    return {
      problem:
        'More than half of your posts cannot stand out from the middle one. Count only those with at least five times its views.',
    }
  const [low, high] = shareRange(big, posts)
  const soon = postsFor(0.5, high)
  if (big === 0)
    return {
      headline: 'Not known yet',
      after: `None of ${show(posts)} posts stood out, so nobody can work out a date from them`,
      readings: [
        {
          label: `The share is most likely below ${inHundred(high)}.`,
          text: `If it is just below that, an even chance takes about ${show(soon)} more posts, or ${weeks(soon, week)} at your pace. If it is lower, it takes longer.`,
        },
        {
          label: 'What we would do next:',
          text: 'Change one thing in the next ten posts, such as the opening or the format. More of the same may not help.',
        },
      ],
    }
  const share = big / posts
  const even = postsFor(0.5, share)
  const sure = postsFor(0.9, share)
  const late = postsFor(0.5, low)
  return {
    headline: `About ${weeks(even, week)}`,
    after: `for an even chance of one post that stands out. That is ${show(even)} posts at your pace`,
    readings: [
      {
        label: `Nine chances in ten: about ${weeks(sure, week)}.`,
        text: `That is ${show(sure)} posts. One time in ten it takes even longer.`,
      },
      {
        label: `The even chance can lie anywhere from ${weeks(soon, week)} to ${weeks(late, week)}.`,
        text: `You counted ${show(big)} in ${show(posts)}. The true share can lie anywhere between ${inHundred(low)} and ${inHundred(high)}.`,
      },
      {
        label: `After 12 weeks: ${Math.round(100 * chanceIn(12 * week, share))} chances in 100.`,
        text: `That is for ${show(12 * week)} posts, if you get no better and no worse.`,
      },
    ],
  }
}
