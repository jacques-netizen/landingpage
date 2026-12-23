/** The most characters Instagram allows in a bio (its help page, read on 2026-12-23). */
export const BIO_LIMIT = 150

/** Words that fit nearly anyone, so they tell a stranger nothing. */
const VAGUE = ['passionate', 'dreamer', 'visionary', 'guru', 'ninja', 'hustler', 'motivated', 'lifestyle']

type Input = { help: string; proof: string; step: string }
type Reading = { label: string; text: string }

export type BioCheck = {
  /** The bio, one part on each line. */
  bio: string
  length: number
  readings: Reading[]
}

const clean = (t: string) => t.replace(/\s+/g, ' ').trim()

/** Puts the three parts of a bio together and says what a stranger may still miss. */
export function checkBio(input: Input): BioCheck {
  const [help, proof, step] = [clean(input.help), clean(input.proof), clean(input.step)]
  const bio = [help, proof, step].filter(Boolean).join('\n')
  const over = bio.length - BIO_LIMIT
  const vague = VAGUE.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(bio))
  return {
    bio,
    length: bio.length,
    readings: [
      {
        label: 'Length',
        text:
          over > 0
            ? `${over} too many. Cut the line a stranger would miss least.`
            : 'It fits. You do not have to use the space that is left.',
      },
      {
        label: 'Who it is for',
        text: !help
          ? 'Missing. This is the line to write first.'
          : /^(i am|i['’]m)\b/i.test(help)
            ? 'This starts with you. Try to start with the person you help and what changes for them.'
            : 'Read it to someone who does not know you. Can they say who it is for?',
      },
      {
        label: 'A reason to believe you',
        text: !proof
          ? 'Missing. Say what you have done, and for how long or for whom.'
          : /\d/.test(proof)
            ? 'There is a number in it, which is easy to picture. Make sure you can show where it comes from.'
            : 'There is no number in it. That is fine if you name a job, a client or a piece of work people can look up.',
      },
      {
        label: 'The next step',
        text: !step
          ? 'Missing. Tell people what to do next.'
          : /\b(and|or)\b|&/i.test(step)
            ? 'This may ask for more than one thing. Keep the one you want most.'
            : 'One step. Check that your first link leads exactly there.',
      },
      ...(vague.length
        ? [
            {
              label: 'Words to replace',
              text: `${vague.join(', ')}. These fit nearly anyone. Say what you do instead.`,
            },
          ]
        : []),
    ],
  }
}
