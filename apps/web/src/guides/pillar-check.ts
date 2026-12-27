export type PillarInput = { who: string; topics: { name: string; questions: string }[] }
type Post = { week: number; topic: string; question: string }
type Reading = { label: string; text: string }

/** The made-up sleep coach the page starts with. */
export const PILLAR_EXAMPLE: PillarInput = {
  who: 'parents whose baby does not sleep through the night',
  topics: [
    {
      name: 'Early mornings',
      questions:
        'Why does my baby wake up at 4?\nShould I bring the baby into my bed?\nDoes a later bedtime help?\nWhen can I call it morning?',
    },
    {
      name: 'A calm evening',
      questions:
        'What do we do in the last hour?\nHow long should a bath take?\nWhat if both parents work late?\nHow do I stop the crying at bedtime?',
    },
    {
      name: 'Families I helped',
      questions:
        'What changed for a family with twins?\nWhat did I get wrong with my own baby?\nWhat does a first call look like?\nWhat would I tell my first family today?',
    },
  ],
}

/** Four weeks with one post for each topic in every week. */
export const WEEKS = 4

/** Names that say what kind of post it is, or a whole field, so a stranger cannot tell what is coming. */
const WIDE = [
  'behind the scenes',
  'business',
  'education',
  'entertainment',
  'inspiration',
  'lifestyle',
  'marketing',
  'mindset',
  'motivation',
  'promotion',
  'tips',
  'value',
]

const clean = (t: string) => t.replace(/'/g, '’').replace(/\s+/g, ' ').trim()
const list = (t: string) => [...new Set(t.split('\n').map(clean).filter(Boolean))]

/** Lays the questions out over four weeks and reads the topics. It knows the words only, not how a video will do. */
export function planPillars(input: PillarInput): { plan: Post[]; readings: Reading[] } {
  const topics = input.topics
    .map((t, i) => ({ name: clean(t.name) || `Topic ${i + 1}`, named: !!clean(t.name), questions: list(t.questions) }))
    .filter((t) => t.named || t.questions.length)
  if (!topics.length) return { plan: [], readings: [] }
  const plan = Array.from({ length: WEEKS }, (_, w) =>
    topics.flatMap((t) => (t.questions[w] ? [{ week: w + 1, topic: t.name, question: t.questions[w] }] : [])),
  ).flat()
  const short = topics.filter((t) => t.questions.length < WEEKS)
  const wide = topics.filter((t) => WIDE.includes(t.name.toLowerCase()))
  return {
    plan,
    readings: [
      {
        label: 'Who it is for',
        text: clean(input.who)
          ? `Read every question again as one of these people: ${clean(input.who)}. Take out the ones they would never ask.`
          : 'Missing. Without one kind of person in mind, you cannot tell a good question from a bad one.',
      },
      {
        label: 'Enough to say',
        text: short.length
          ? `${short.map((t) => `${t.name} needs ${WEEKS - t.questions.length} more`).join('. ')}. If you cannot find four questions, the topic may be too small, or you may not know it well enough yet.`
          : 'Every topic has at least four questions. That is enough for a fair first test.',
      },
      ...(wide.length
        ? [
            {
              label: 'Too wide',
              text: `${wide.map((t) => t.name).join(', ')}. A stranger cannot tell what you will talk about. Name the problem or the subject.`,
            },
          ]
        : []),
      ...(topics.length < 3
        ? [
            {
              label: 'Something to compare',
              text: 'With three topics you can see which one brings the right people. With fewer you learn less from the same work.',
            },
          ]
        : []),
    ],
  }
}
