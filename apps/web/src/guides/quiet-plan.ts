export type QuietInput = { posts: number; film: number; limit: number; days: number; write: number; replies: number }

/** The plan is made for four weeks, because filming days are easier to count in a month than in a week. */
const WEEKS = 4
const REPLY_DAYS = 5

export type QuietPlan = {
  /** Posts in four weeks: all of them, the ones on camera, and the ones made alone. */
  total: number
  camera: number
  quiet: number
  /** Videos in one filming day before the reader's own limit is reached. */
  perDay: number
  /** Minutes a week in front of the camera, answering people, and working alone. */
  week: { camera: number; replies: number; alone: number }
  text: string
}

/** Fits a month of posts to the talking one person can do, and says how many have to be made without it. */
export function quietPlan({ posts, film, limit, days, write, replies }: QuietInput): QuietPlan | null {
  const total = posts * WEEKS
  if (!total || !film) return null
  const perDay = Math.floor(limit / film)
  const camera = Math.min(total, perDay * days)
  const quiet = total - camera
  const text = !days
    ? 'You filled in no filming days, so every post has to be made without talking to a camera. One short day already changes that.'
    : !perDay
      ? 'One video takes longer than you can talk in a day. Film one answer to one question, so each video gets shorter.'
      : !quiet
        ? `You can film the whole month in ${days === 1 ? 'one day' : `${Math.ceil(camera / perDay)} of your filming days`}. On the other days nobody has to see you.`
        : camera >= quiet
          ? 'At least half of your month fits into your filming days. Make the rest in one of the quiet ways below.'
          : 'Most of your posts will be quiet ones. If you want your face in more of them, add a short filming day before you make one day longer.'
  return {
    total,
    camera,
    quiet,
    perDay,
    week: { camera: (camera * film) / WEEKS, replies: replies * REPLY_DAYS, alone: (total * write) / WEEKS },
    text,
  }
}

/** Minutes as people say them: 45 minutes, 1 hour, 2 hours 5 minutes. */
export function minutesText(minutes: number): string {
  const all = Math.round(minutes)
  const h = Math.floor(all / 60)
  const m = all % 60
  const part = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  return [h ? part(h, 'hour') : '', m || !h ? part(m, 'minute') : ''].filter(Boolean).join(' ')
}
