type Input = { price: number; hours: number; weeks: number; hour: number; client: number; now: number }

export type CoachMath = {
  /** What the numbers say, or what is still missing. */
  text: string
  /** The fee and the reader's own time in dollars, and the extra clients that cover each. */
  cost: { time: number; full: number; forFee: number; forAll: number } | null
}

/** What paid help costs with the reader's own hours in it, and how many extra clients pay that back. */
export function coachMath({ price, hours, weeks, hour, client, now }: Input): CoachMath {
  if (!client) return { text: 'Fill in what one new client leaves you after your costs.', cost: null }
  const time = hours * weeks * hour
  const full = price + time
  if (!full) return { text: 'Fill in the price of the help, or the hours you would put in.', cost: null }
  const forAll = Math.ceil(full / client)
  const text = !hours
    ? 'You filled in no hours of your own. With coaching you make the content yourself, so add the time it takes.'
    : !now
      ? 'You have no clients yet, so there is nothing to compare this with. Try to win your first one before you pay for help.'
      : forAll > now
        ? `That is more than the ${now.toLocaleString('en-US')} you win in a year now, so you would have to more than double. That is a big bet. Look for a smaller first step.`
        : `You win ${now.toLocaleString('en-US')} in a year now. To earn this back within a year you would need ${(now + forAll).toLocaleString('en-US')}, which is ${Math.round((100 * forAll) / now)} percent more.`
  return { text, cost: { time, full, forFee: Math.ceil(price / client), forAll } }
}
