import { roundPlan } from './follower-math'

type Input = { views: number; asked: number; calls: number; clients: number; goal: number }

export type ClientMath = {
  /** What the numbers say, or which step to work on first. */
  text: string
  /** What the goal takes at the reader's own rates, or null when a step is still empty. */
  need: { views: number; asked: number; calls: number } | null
  /** Views the goal would take with one client more or one fewer last month. */
  range: { more: number; fewer: number | null } | null
}

const stop = (text: string): ClientMath => ({ text, need: null, range: null })

/** Works back from the clients someone wants to the calls, enquiries and views it takes at their own rates. */
export function clientMath({ views, asked, calls, clients, goal }: Input): ClientMath {
  if (!views) return stop('Fill in your views first.')
  if (!asked)
    return stop(
      'People watch, but nobody asks yet. Work on this step first: say who you help, and ask for one thing in the video.',
    )
  if (!calls)
    return stop(
      'People ask, but nobody books a call. Work on this step first: look at how fast and how you answer them.',
    )
  if (!clients)
    return stop('People talk to you, but nobody buys yet. Work on this step first: look at the call and the offer.')
  if (!goal) return stop('Fill in how many clients you want.')
  const viewsFor = (won: number) => roundPlan((goal * views) / won)
  return {
    text:
      clients < 5
        ? 'You are counting very few clients, so one yes or no changes the sum a lot. Add up three months if you can.'
        : 'This is a sum with your own numbers and not a promise.',
    need: {
      views: viewsFor(clients),
      asked: Math.ceil((goal * asked) / clients),
      calls: Math.ceil((goal * calls) / clients),
    },
    range: { more: viewsFor(clients + 1), fewer: clients > 1 ? viewsFor(clients - 1) : null },
  }
}
