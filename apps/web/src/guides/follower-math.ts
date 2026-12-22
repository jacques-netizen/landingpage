/**
 * New followers per 1,000 views on the founder's own reels: the lowest and highest seen, plus the
 * ordinary good reel (10 from 23,876 views) and the breakout (1,311 from 181,763 views).
 */
export const LOWEST_RATE = 0.4
export const HIGHEST_RATE = 9.6

type Input = { views: number; followers: number; goal: number }
type Row = { label: string; rate: number; views: number }

export type FollowerMath = {
  /** New followers per 1,000 views, or null when no views are filled in. */
  rate: number | null
  text: string
  /** Views needed for the goal at each rate. */
  rows: Row[]
}

/** Two figures are enough for a plan: 2,476,190 reads as an exact forecast, 2,500,000 does not. */
export function roundPlan(v: number): number {
  if (v < 100) return Math.ceil(v)
  const step = 10 ** (Math.floor(Math.log10(v)) - 1)
  return Math.round(v / step) * step
}

export function followerMath({ views, followers, goal }: Input): FollowerMath {
  const rate = views > 0 ? (1000 * followers) / views : null
  const need = (r: number) => roundPlan((goal / r) * 1000)
  const row = (label: string, r: number): Row => ({ label, rate: r, views: need(r) })
  return {
    rate,
    text:
      rate === null
        ? 'Fill in the number of views first.'
        : followers === 0
          ? 'No new followers yet, so there is no rate to plan with. Add up your last ten reels and try again.'
          : rate < LOWEST_RATE
            ? 'This is below the lowest reel we measured on our founder’s account, which was 0.4.'
            : rate <= HIGHEST_RATE
              ? 'This is inside the range of our founder’s reels, which goes from 0.4 to 9.6.'
              : 'This is above the best reel we measured on our founder’s account, which was 9.6.',
    rows:
      goal > 0
        ? [
            ...(rate ? [row('At your rate', rate)] : []),
            row('At our lowest rate', LOWEST_RATE),
            row('At our highest rate', HIGHEST_RATE),
          ]
        : [],
  }
}
