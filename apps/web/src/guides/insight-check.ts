/** The length and the average watch time in seconds, and the skip rate as a percentage. */
export type Insights = { length: number; average: number; skip: number }
type Reading = { label: string; text: string }
export type InsightResult = { stay: [number, number]; readings: Reading[] } | { problem: string }

/** Instagram counts a skip in the first three seconds. We do not see when exactly, so the sum takes the middle. */
const OPENING = 3
const SKIPPED_AFTER = OPENING / 2
/** Points of skip rate that two reels with about 1,000 views each can differ by chance. */
export const SAME_SKIP = 5
const SAME_SECONDS = 1
/** Longer videos lose more of their viewers, so the middle is only compared when the lengths are close. */
const SAME_LENGTH = 1.25

export const INSIGHT_EXAMPLE: [Insights, Insights] = [
  { length: 30, average: 8, skip: 55 },
  { length: 30, average: 10, skip: 28 },
]

/** Average seconds watched by the people who did not skip, when the others left after `left` seconds. */
export const stayed = ({ average, skip }: Insights, left = SKIPPED_AFTER) =>
  Math.max(OPENING, (average - (skip / 100) * left) / (1 - skip / 100))

/** Splits the gap in average watch time, second minus first, into the opening and the part after it. */
export function splitGap(a: Insights, b: Insights): { opening: number; middle: number } {
  const [keepA, keepB] = [1 - a.skip / 100, 1 - b.skip / 100]
  const [restA, restB] = [stayed(a), stayed(b)]
  return {
    opening: (keepB - keepA) * ((restA + restB) / 2 - SKIPPED_AFTER),
    middle: ((keepA + keepB) / 2) * (restB - restA),
  }
}

/** Margin, in points of skip rate, that two reels with this many first views each can differ by chance (95 of 100 times). */
export const chanceGap = (views: number) => 196 * Math.sqrt((2 * 0.25) / views)

const one = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 1 })
const secs = (v: number) => `${one(v)} ${one(v) === '1' ? 'second' : 'seconds'}`
const NAME = ['the first reel', 'the second reel'] as const
const start = (t: string) => t[0]!.toUpperCase() + t.slice(1)

/** Which of the two is better: 0, 1, or null when the gap is too small or depends on when people skipped. */
function betterMiddle(a: Insights, b: Insights): 0 | 1 | null {
  const gaps = [0, SKIPPED_AFTER, OPENING].map((left) => stayed(b, left) - stayed(a, left))
  if (Math.abs(gaps[1]!) < SAME_SECONDS) return null
  return gaps.every((g) => g > 0) ? 1 : gaps.every((g) => g < 0) ? 0 : null
}

/** Compares two reels of one account and says whether the opening or the middle made the difference. */
export function compareInsights(a: Insights, b: Insights): InsightResult {
  for (const [i, r] of [a, b].entries()) {
    if (!r.length || !r.average) return { problem: `Fill in the length and the average watch time of ${NAME[i]}.` }
    if (r.length <= OPENING)
      return { problem: `${start(NAME[i]!)} is too short. This works for reels longer than three seconds.` }
    if (r.skip >= 100) return { problem: `The skip rate of ${NAME[i]} has to be below 100 percent.` }
    if (r.average / (1 - r.skip / 100) < OPENING)
      return {
        problem: `The numbers of ${NAME[i]} do not fit together. Check the average watch time and the skip rate.`,
      }
  }
  const opening = Math.abs(a.skip - b.skip) < SAME_SKIP ? null : a.skip < b.skip ? 0 : 1
  const alike = Math.max(a.length, b.length) / Math.min(a.length, b.length) <= SAME_LENGTH
  const middle = alike ? betterMiddle(a, b) : null
  const readings: Reading[] = [
    {
      label: opening === null ? 'The openings did about the same.' : `${start(NAME[opening])} has the better opening.`,
      text: `The skip rates are ${one(a.skip)} and ${one(b.skip)} percent. On our founder’s account, normal reels are above 50 and breakouts were between 25 and 30.`,
    },
  ]
  if (alike) {
    const gap = b.average - a.average
    const split = splitGap(a, b)
    const part = (v: number) => `${v >= 0 ? 'added' : 'took away'} about ${secs(Math.abs(v))}`
    const many = (r: Insights) => `about ${secs(Math.round(stayed(r)))} of ${one(r.length)}`
    readings.push({
      label:
        middle === null
          ? 'We see no clear gap after the opening.'
          : `${start(NAME[middle])} holds people better after that.`,
      text: `People who stay watch ${NAME[0]} for ${many(a)}, and ${NAME[1]} for ${many(b)}.${
        stayed(a) > a.length || stayed(b) > b.length
          ? ' More than the full length means that people watched it again.'
          : ''
      }`,
    })
    if (Math.abs(gap) >= 0.1 && (opening !== null || middle !== null))
      readings.push({
        label: `On average, the second reel is watched ${secs(Math.abs(gap))} ${gap > 0 ? 'longer' : 'shorter'}.`,
        text: `Its opening ${part(split.opening)} and the part after it ${part(split.middle)}.`,
      })
  } else
    readings.push({
      label: 'The lengths are too different to compare the rest.',
      text: 'People watch a smaller part of a long video, whatever is in it. Pick two reels of about the same length.',
    })
  readings.push({ label: 'What we would do next:', text: next(opening, middle, alike) })
  return { stay: [100 - a.skip, 100 - b.skip], readings }
}

function next(opening: 0 | 1 | null, middle: 0 | 1 | null, alike: boolean): string {
  if (opening !== null && middle !== null && opening !== middle)
    return `Put the opening of ${NAME[opening]} on the middle part of ${NAME[middle]}, and post it as a new trial reel. It is a test: a strong opening also keeps people who leave a little later.`
  if (opening !== null && opening === middle)
    return `Make a new version of ${NAME[opening]}. Keep the opening and change the part after it.`
  if (opening !== null)
    return `Use the kind of opening of ${NAME[opening]} again${alike ? ', and try a new middle part under it' : ''}.`
  if (middle !== null) return `Keep the middle part of ${NAME[middle]} and test two new openings on it.`
  return alike
    ? 'These two are too close to learn from. Compare your best reel with a normal one.'
    : 'Compare one of them with a reel of about the same length.'
}
