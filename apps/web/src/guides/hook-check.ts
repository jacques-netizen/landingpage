export type HookInput = { who: string; problem: string; usual: string; proof: string; own: string }
type Line = { kind: string; line: string; then: string }
type Reading = { label: string; text: string }

/** The made-up sleep coach the page starts with. */
export const HOOK_EXAMPLE: HookInput = {
  who: 'parents who are up before the sun',
  problem: 'your baby wakes up at 4 in the morning',
  usual: 'putting the baby to bed later',
  proof: 'I have worked with 40 families',
  own: 'Hi guys, welcome back, today I want to share a secret about sleep',
}

/** Words said in three seconds by someone who speaks 150 words a minute, rounded up. */
export const WORDS_IN_THREE_SECONDS = 8

/** Phrases that promise something without saying what it is. */
const EMPTY = [
  'secret',
  'game changer',
  'life changing',
  'mind blowing',
  'you won’t believe',
  'wait for it',
  'must see',
]

const clean = (t: string) => t.replace(/'/g, '’').replace(/\s+/g, ' ').trim()
const part = (t: string) => clean(t).replace(/[.!?,;:]+$/, '')
const big = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** Six kinds of opening lines from four facts. A line whose fact is missing is left out. */
export function hookLines(input: HookInput): Line[] {
  const [who, problem, usual, proof] = [part(input.who), part(input.problem), part(input.usual), part(input.proof)]
  return [
    ...(problem
      ? [
          {
            kind: 'Name the problem',
            line: `${big(problem)}. Here is the first thing I would change.`,
            then: 'Say that first thing within the next few seconds.',
          },
          {
            kind: 'Ask what they do now',
            line: `What do you do when ${problem}?`,
            then: 'Give the answer most people would give, and then yours.',
          },
        ]
      : []),
    ...(usual
      ? [
          {
            kind: 'Start with the mistake',
            line: `Most people try ${usual}. I would stop that first.`,
            then: 'Explain why it does not help, and what to do instead.',
          },
          {
            kind: 'Show a test',
            line: `I tried ${usual} for a week. This is what happened.`,
            then: 'Show the result. Use this one only if you really did it.',
          },
        ]
      : []),
    ...(who
      ? [
          {
            kind: 'Say who it is for',
            line: `This one is for ${who}.`,
            then: 'Go straight to one problem only they have.',
          },
        ]
      : []),
    ...(proof
      ? [
          {
            kind: 'Start with your work',
            line: `${big(proof)}. I tell all of them the same thing first.`,
            then: 'Say that thing. The number has to be true.',
          },
        ]
      : []),
  ]
}

/** Reads the line someone already has. It looks at the words only and cannot know how a video will do. */
export function checkHook(own: string): Reading[] {
  const line = clean(own)
  if (!line) return []
  const words = line.split(' ').length
  const seconds = Math.max(1, Math.round((words * 60) / 150))
  const empty = EMPTY.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(line.replace(/-/g, ' ')))
  return [
    {
      label: 'Length',
      text: `${words} ${words === 1 ? 'word' : 'words'}, about ${seconds} ${seconds === 1 ? 'second' : 'seconds'} at a normal speaking speed. ${
        words > WORDS_IN_THREE_SECONDS
          ? `The first ${WORDS_IN_THREE_SECONDS} words are what people hear in three seconds: “${line.split(' ').slice(0, WORDS_IN_THREE_SECONDS).join(' ')}”. Do they work alone?`
          : 'All of it fits in the first three seconds.'
      }`,
    },
    {
      label: 'The start',
      text: /^(hi|hey|hello|welcome|good morning|what[’]?s up|my name|i am|i[’]m|so today|today|in this video)\b/i.test(
        line,
      )
        ? 'It starts with a greeting or with you. Try to cut everything before the first word about the viewer or the problem.'
        : 'It gets to the subject without a greeting.',
    },
    ...(empty.length
      ? [
          {
            label: 'Words to replace',
            text: `${empty.join(', ')}. These promise something without saying what it is. Name the thing.`,
          },
        ]
      : []),
  ]
}
