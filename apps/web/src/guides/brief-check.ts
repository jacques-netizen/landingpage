/** Words two people can read in two ways, so a clip gets rejected for a rule nobody could follow. */
const VAGUE = ['high quality', 'good', 'nice', 'engaging', 'viral', 'creative', 'professional', 'on brand', 'authentic']

/** Labels the FTC, the US consumer regulator, calls unclear when they stand alone (read on 2026-12-25). */
const UNCLEAR = ['sp', 'spon', 'collab', 'ambassador', 'partner', 'gifted']

export type BriefInput = {
  goal: string
  people: string
  footage: string
  must: string
  never: string
  label: string
  rate: string
  minimum: string
  limit: string
  budget: string
}

/** A made-up campaign, the same one the guide explains line by line. */
export const EXAMPLE: BriefInput = {
  goal: 'Get people who want to open a small bakery to look up the podcast “Flour and Rent”.',
  people: 'People in the US and the UK who bake at home and think about selling.',
  footage: 'The folder with episodes 1 to 12. Start with episode 4, minute 12: the month the oven broke.',
  must: 'The name of the podcast in text on the screen\nAt least 15 seconds long\nThe host’s own voice, not a voice-over',
  never: 'Changing what the host says\nClips about her children',
  label: 'The word “Ad” on the screen from the first second, and “Ad:” at the start of the caption.',
  rate: '2',
  minimum: '10000',
  limit: '300',
  budget: '3000',
}

export type BriefCheck = {
  /** The brief as plain text, ready to copy. */
  brief: string
  readings: { label: string; text: string }[]
}

const clean = (t: string) => t.replace(/\s+/g, ' ').trim()
const lines = (t: string) =>
  t
    .split('\n')
    .map((l) => clean(l).replace(/^[-*•]\s*/, ''))
    .filter(Boolean)
const has = (text: string, word: string) => new RegExp(`(^|[^a-z])${word}($|[^a-z])`, 'i').test(text)
const amount = (t: string) => Number(t.replace(/[^0-9.]/g, '').slice(0, 12)) || 0
const n = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 2 })

/** What the four pay numbers mean together, or null while one that is needed is missing. */
export function briefMoney(input: Pick<BriefInput, 'rate' | 'limit' | 'budget'>) {
  const [rate, limit, budget] = [amount(input.rate), amount(input.limit), amount(input.budget)]
  if (!rate || !limit || !budget) return null
  return {
    /** Views the budget pays for. */
    views: Math.floor((budget / rate) * 1000),
    /** Views after which one clip earns no more. */
    full: Math.ceil((limit / rate) * 1000),
    /** Clips at the limit that use up the budget. */
    clips: Math.ceil(budget / limit),
  }
}

/** Puts a clipping brief together and says what a clipper could still read in two ways. */
export function checkBrief(input: BriefInput): BriefCheck {
  const [goal, people, footage, label] = [input.goal, input.people, input.footage, input.label].map(clean) as [
    string,
    string,
    string,
    string,
  ]
  const [must, never] = [lines(input.must), lines(input.never)]
  const [rate, minimum, limit, budget] = [input.rate, input.minimum, input.limit, input.budget].map(amount) as [
    number,
    number,
    number,
    number,
  ]
  const list = (items: string[]) => items.map((i) => `- ${i}`).join('\n')
  const pay = [
    rate ? `$${n(rate)} for every 1,000 views` : '',
    minimum ? `A clip needs ${n(minimum)} views before it earns` : '',
    limit ? `One clip can earn $${n(limit)} at most` : '',
    budget ? `The campaign closes when $${n(budget)} is used` : '',
  ].filter(Boolean)
  const parts: [string, string][] = [
    ['WHAT THIS IS FOR', goal],
    ['WHO SHOULD SEE IT', people],
    ['WHERE THE FOOTAGE IS', footage],
    ['EVERY CLIP MUST HAVE', list(must)],
    ['NOT ALLOWED', list(never)],
    ['HOW TO MARK THE POST AS PAID', label],
    ['PAY', list(pay)],
  ]
  const words = [goal, people, footage, ...must, ...never].join(' \n ')
  const vague = VAGUE.filter((w) => has(words, w))
  const plain = has(label, 'ad') || has(label, 'advertisement') || has(label, 'sponsored') || has(label, 'paid ad')
  const unclear = UNCLEAR.filter((w) => has(label, w))
  const money = briefMoney(input)
  return {
    brief: parts
      .filter(([, text]) => text)
      .map(([title, text]) => `${title}\n${text}`)
      .join('\n\n'),
    readings: [
      {
        label: 'What it is for',
        text: goal
          ? 'Read it to someone who does not know you. Can they say what a viewer should do or remember?'
          : 'Missing. Write this line first, because every other line follows from it.',
      },
      {
        label: 'The rules',
        text: !must.length
          ? 'Missing. Say what a clip needs before you pay for it.'
          : `${must.length + never.length} in total. Go through them one by one: would you really refuse to pay for a clip with a million views over this one? If not, make it a tip and not a rule.`,
      },
      {
        label: 'The paid label',
        text: !label
          ? 'Missing. Give the exact words, so nobody has to guess.'
          : plain
            ? 'It uses a plain word. Say where it goes too: in the video itself, and not only in the caption.'
            : unclear.length
              ? `The FTC in the US finds this unclear: ${unclear.join(', ')}. “Ad” or “Sponsored” is plain.`
              : 'Would a stranger see at once that this is paid? “Ad” or “Sponsored” is plain.',
      },
      {
        label: 'The money',
        text: money
          ? `The budget pays for ${n(money.views)} views. A clip stops earning at ${n(money.full)} views, and ${n(money.clips)} ${money.clips === 1 ? 'clip' : 'clips'} at the limit would use up everything.${
              money.clips < 10 ? ' That is few. A lower limit leaves room for more clips to be tried.' : ''
            }`
          : 'Fill in the rate, the limit per clip and the budget to see what they mean together.',
      },
      ...(vague.length
        ? [
            {
              label: 'Words to replace',
              text: `${vague.join(', ')}. The clipper and the person who checks can read these differently. Say what you want to see on the screen.`,
            },
          ]
        : []),
    ],
  }
}
