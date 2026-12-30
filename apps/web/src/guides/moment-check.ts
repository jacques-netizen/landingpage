type Sentence = { text: string; words: number; at: string | null; speaker: string }
export type Moment = {
  at: string | null
  seconds: number
  first: string
  text: string
  good: string[]
  check: string[]
}
export type Moments = { words: number; minutes: number; moments: Moment[]; problem: string | null }

/** Average episode in Spotify's set of 100,000 podcasts: 5,728 words in 31.6 minutes, rounded. */
export const WORDS_A_MINUTE = 180
/** A moment is 15 to 45 seconds long, and we look for one of about 30. */
const SHORTEST = 45
const LONGEST = 135
const AIM = 90
const MOST = 5

/** A made-up conversation, so the finder has something to show before a transcript is pasted. */
export const MOMENT_EXAMPLE = `[00:00] Host: Welcome back to Flour and Rent. Thanks for being here. It was quite a week.
[00:09] Host: So tell people what happened there.
[00:12] Guest: Yeah, that was the week everything went wrong. He called me and said it could not be fixed. They wanted the money the same day.
[00:24] Host: What did your first shop cost you before you sold one loaf?
[00:28] Guest: My first shop cost me $31,000 before I sold a single loaf. The oven was 14,000 of that. I bought it new, because I thought a serious baker needs a new oven. Six months later I saw the same one, two years old, for less than half. If I started again, I would buy the old oven and keep the rest for rent. Rent is what closes a bakery.
[00:58] Host: And then the oven broke.
[01:01] Guest: It did. In December. That was funny in a way.
[01:06] Guest: Most people open a bakery because they love baking. I bake for about two hours a day. The other eight I answer messages, count flour and talk to the landlord. Nobody tells you that. If you want to bake all day, keep your job and bake on Sundays.
[01:27] Host: That is a good place to stop. See you next week.`

const CLOCK = String.raw`\d{1,2}:\d{2}(?::\d{2})?`
/** A time at the start of a row, or anywhere in brackets. "I woke up at 4:30" is not one. */
const TIME = new RegExp(String.raw`^\s*(${CLOCK})(?:[.,]\d+)?(?=\s|$)|[[(](${CLOCK})(?:[.,]\d+)?[\])]`)
/** "Anna Smith  0:12" on a row of its own. */
const NAME_ROW = new RegExp(String.raw`^\s*(\p{Lu}[\p{L}\d .’-]{0,28}?):?\s+[[(]?(${CLOCK})[\])]?\s*$`, 'u')
const LEANS =
  /^(and|but|so|because|or|then|that|this|it|those|these|he|she|they|him|her|them|there|yeah|yes|no|um|uh|right|exactly|okay|ok|like|which|also|same)\b/i
const CLOSING = /\b(welcome back|thanks for|thank you for|see you next|subscribe|sponsor|this episode is|promo code)\b/i
const POINTS = /\b(he|she|they|him|her|them|there|those|these)\b/gi

const count = (t: string) => t.split(/\s+/).filter(Boolean).length

/** Splits a transcript into sentences and remembers the last time and speaker it passed. */
function readTranscript(raw: string): Sentence[] {
  const out: Sentence[] = []
  let at: string | null = null
  let speaker = ''
  for (const row of raw.split(/\n+/)) {
    // Rows of a subtitle file that hold no words: its heading and the number of each line.
    if (/^\s*(\d+|WEBVTT.*)\s*$/.test(row)) continue
    const header = NAME_ROW.exec(row)
    if (header) {
      speaker = header[1]!.trim()
      at = header[2]!
      continue
    }
    const time = TIME.exec(row)
    if (time) at = time[1] ?? time[2]!
    if (row.includes('-->')) continue
    let line = time ? row.replace(time[0], ' ') : row
    const name = /^\s*(\p{Lu}[\p{L}\d .’-]{0,28}):\s/u.exec(line)
    if (name) {
      speaker = name[1]!.trim()
      line = line.slice(name[0].length)
    }
    // A listener who only says "Right." does not end the other person's story.
    if (name && count(line) <= 3 && !line.includes('?')) {
      speaker = out[out.length - 1]?.speaker ?? speaker
      continue
    }
    for (const part of line.trim().match(/.+?(?:[.!?…]+["”’)]*(?=\s|$)|$)/g) ?? []) {
      const text = part.trim()
      if (!text) continue
      const last = out[out.length - 1]
      // Subtitle files break a sentence over several rows.
      if (last && last.speaker === speaker && !/[.!?…]["”’)]*$/.test(last.text)) {
        last.text += ` ${text}`
        last.words = count(last.text)
      } else out.push({ text, words: count(text), at, speaker })
    }
  }
  return out
}

/** Reads what speaks for a passage and what to look at before cutting it. Only the words are known. */
function judge(part: Sentence[], next: Sentence | undefined): Omit<Moment, 'at' | 'seconds' | 'first' | 'text'> {
  const text = part.map((p) => p.text).join(' ')
  const opening = part[0]!.text
  // "Most people think they can" explains its own "they".
  const pointing = /\b(people|everyone|nobody|who)\b/i.test(opening)
    ? []
    : [...new Set((opening.match(POINTS) ?? []).map((w) => w.toLowerCase()))]
  return {
    good: [
      'The first sentence does not lean on the one before it.',
      ...(opening.endsWith('?') ? ['It opens with a question.'] : []),
      ...(/\d/.test(text) ? ['It has a number in it.'] : []),
      ...(/\b(I|my|we|our)\b/.test(text) ? ['Somebody tells it from their own life or work.'] : []),
      ...(/\b(but|instead|until|most people|nobody|everyone|if i started|i thought)\b/i.test(text)
        ? ['Something may turn out different than expected.']
        : []),
      ...(!next || next.speaker !== part[part.length - 1]!.speaker ? ['It ends where the speaker stops.'] : []),
    ],
    check: [
      ...(pointing.length
        ? [`The first sentence says “${pointing.join('”, “')}”. Would a stranger know who or what that is?`]
        : []),
      ...(next && next.speaker === part[part.length - 1]!.speaker
        ? ['The speaker goes on after this. Listen on, in case the next sentence changes the meaning.']
        : []),
    ],
  }
}

/** Finds up to five passages of 15 to 45 seconds that can be understood alone. It cannot predict views. */
export function findMoments(raw: string): Moments {
  const all = readTranscript(raw.replace(/'/g, '’'))
  const words = all.reduce((n, x) => n + x.words, 0)
  const result = (moments: Moment[], problem: string | null) => ({
    words,
    minutes: Math.max(1, Math.round(words / WORDS_A_MINUTE)),
    moments,
    problem,
  })
  if (words < SHORTEST)
    return result([], words ? 'Paste a longer piece. A minute of talking is about 180 words.' : null)
  if (words / all.length > 60)
    return result(
      [],
      'This transcript has hardly any full stops, so we cannot see where a sentence ends. Use a version with punctuation.',
    )

  const options: { from: number; to: number; score: number; moment: Moment }[] = []
  all.forEach((start, from) => {
    if (start.words < 5 || LEANS.test(start.text) || CLOSING.test(start.text)) return
    let total = 0
    let best: (typeof options)[number] | null = null
    for (let to = from; to < all.length; to++) {
      if (CLOSING.test(all[to]!.text)) break
      // Two people fit in one clip when one asks and the other answers.
      const before = all[to - 1]
      if (to > from && before!.speaker !== all[to]!.speaker && !before!.text.endsWith('?')) break
      total += all[to]!.words
      if (total > LONGEST) break
      // Stopping on a question leaves the answer out.
      if (total < SHORTEST || all[to]!.text.endsWith('?')) continue
      const part = all.slice(from, to + 1)
      const j = judge(part, all[to + 1])
      const score = j.good.length - j.check.length - Math.abs(total - AIM) / AIM
      if (!best || score > best.score)
        best = {
          from,
          to,
          score,
          moment: {
            at: start.at,
            seconds: Math.round((total * 60) / WORDS_A_MINUTE),
            first: start.text,
            text: part.map((p) => p.text).join(' '),
            ...j,
          },
        }
    }
    if (best) options.push(best)
  })
  const chosen: typeof options = []
  for (const o of options.sort((a, b) => b.score - a.score || a.from - b.from))
    if (chosen.length < MOST && chosen.every((c) => o.to < c.from || o.from > c.to)) chosen.push(o)
  return result(
    chosen.map((c) => c.moment),
    chosen.length
      ? null
      : 'We found no passage of 15 to 45 seconds that starts well by itself. Try another part of the episode.',
  )
}
