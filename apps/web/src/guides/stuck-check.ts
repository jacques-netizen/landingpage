import { REEL_VIEWS } from './reels'

/** Below this a reel counts as stalled. On the founder's account no reel stood between 367 and 889 views. */
export const STALLED_BELOW = 500
/** 17 of the founder's 83 reels stalled, rounded to one in five for the sum. */
export const STALL_CHANCE = 0.2
export const STUCK_EXAMPLE = '1900, 240, 2100, 180, 1700, 9400, 210, 1500, 2300, 1800'
const MOST = 50

export type StuckReading = { label: string; text: string }
export type StuckResult = { stalled: number; total: number; readings: StuckReading[] }

/**
 * Reads view counts one by one. "1,900" and "1.9K" are single numbers, and spaces or new lines divide them.
 * A list without any space, "300,240,180", is divided at the commas.
 */
export function readViews(text: string): number[] {
  const list = text.trim()
  return list
    .split(/\s/.test(list) ? /[\s;]+|,(?=\s|$)/ : /[,;]/)
    .map((t) => /^(\d[\d,]*(?:\.\d+)?)([km]?)$/i.exec(t.trim()))
    .filter((m) => m !== null)
    .map((m) => {
      const unit = { k: 1e3, m: 1e6 }[m[2]!.toLowerCase()] ?? 1
      return Math.round(Number(m[1]!.replace(/,/g, '')) * unit)
    })
    .slice(0, MOST)
}

/** Chance that at least `low` of `n` reels stall when each one stalls one time in five, whatever the others do. */
export function luck(low: number, n: number): number {
  let term = (1 - STALL_CHANCE) ** n
  let below = 0
  for (let i = 0; i < low; i++) {
    below += term
    term *= ((n - i) / (i + 1)) * (STALL_CHANCE / (1 - STALL_CHANCE))
  }
  return Math.max(0, 1 - below)
}

const middle = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b)
  const i = s.length >> 1
  return s.length % 2 ? s[i]! : (s[i - 1]! + s[i]!) / 2
}
const show = (v: number) => Math.round(v).toLocaleString('en-US')

export function checkStuck(views: number[]): StuckResult | null {
  const total = views.length
  if (total < 5) return null
  const stalled = views.filter((v) => v < STALLED_BELOW).length
  const chance = luck(stalled, total)
  const readings: StuckReading[] = []

  if (stalled === 0)
    readings.push({
      label: 'None of them stalled.',
      text: 'Instagram is showing your reels to people. Work on making single videos better.',
    })
  else if (stalled === total)
    readings.push({
      label: 'All of them stalled.',
      text: 'Open Account Status first. If it is clear and your page is new or small, this can be your normal level for now. Then change the opening and the format, one at a time.',
    })
  else if (chance >= 0.1)
    readings.push({
      label: 'This can be plain luck.',
      text: `If one reel in five stalls, as on our founder’s account, you would see this many or more in about ${Math.round(100 * chance)} out of 100 sets of ${total}. Look at the single videos first.`,
    })
  else
    readings.push({
      label: 'This is more than luck would explain on our account.',
      text: 'Check Account Status. Then put the stalled reels next to the others and look for what they share: the same format, the same opening or a reused video.',
    })

  const fresh = views.filter((v) => v <= 21).length
  if (fresh)
    readings.push({
      label: `${fresh} of them ${fresh === 1 ? 'has' : 'have'} 21 views or fewer.`,
      text: 'If the reel is less than a day old, wait. If it is older, check Account Status and ask if the video was posted before.',
    })

  const mid = middle(views)
  const best = Math.max(...views)
  const ours = middle(REEL_VIEWS)
  readings.push({
    label: `Your middle reel has ${show(mid)} views.`,
    text: `Half of your reels did better and half did worse. Ours has ${show(ours)}. Compare your next ten reels with your own number and not with ours.`,
  })
  if (mid > 0 && best >= 4 * mid)
    readings.push({
      label: `Your best reel has ${show(best)} views, ${show(best / mid)} times the middle one.`,
      text: 'Make a new version of that one next. Keep its opening and change the part after it.',
    })
  return { stalled, total, readings }
}
