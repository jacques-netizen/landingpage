// Member campaign requests (owner, 2026-12-06): the plain words for each status and the checks on the
// two member forms. No server imports, so the form, the pages and the tests share them.
import { parseDollarsToCents } from '@mde/money/dollars'
import { splitMemberBudget } from '@mde/money/member-split'
import { z } from 'zod'

export type Tone = 'good' | 'wait' | 'bad' | 'off'

/** A request's status in plain words, with the tone of its dot. */
export function statusLabel(status: string): { label: string; tone: Tone } {
  switch (status) {
    case 'draft':
      return { label: 'Draft', tone: 'off' }
    case 'awaiting_payment':
      return { label: 'Waiting for payment', tone: 'wait' }
    case 'paid':
      return { label: 'Paid, in review', tone: 'wait' }
    case 'approved':
      return { label: 'Approved', tone: 'good' }
    case 'live':
      return { label: 'Live', tone: 'good' }
    case 'rejected':
      return { label: 'Not approved', tone: 'bad' }
    case 'refunded':
      return { label: 'Refunded', tone: 'off' }
    case 'submitted':
      return { label: 'Application sent', tone: 'wait' }
    case 'contacted':
      return { label: 'The team contacted you', tone: 'good' }
    default:
      return { label: 'Unknown', tone: 'off' }
  }
}

export const PLATFORM_LABELS = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', x: 'X' } as const
export type Platform = keyof typeof PLATFORM_LABELS
export const PLATFORM_KEYS = Object.keys(PLATFORM_LABELS) as Platform[]

const httpsUrl = (message: string) =>
  z
    .string()
    .trim()
    .max(500, 'Keep the link under 500 characters.')
    .refine((v) => {
      try {
        const u = new URL(v)
        return u.protocol === 'https:' && !!u.hostname.includes('.')
      } catch {
        return false
      }
    }, message)

const MAX_RATE_CENTS = 100_000 // $1,000 per 1,000 views: far above any real rate

/** The self-serve campaign form. The minimum budget comes from settings. */
export function campaignFormSchema(minBudgetCents: number) {
  return z.object({
    title: z.string().trim().min(1, 'Give the campaign a title.').max(120, 'Keep the title under 120 characters.'),
    brief: z.string().trim().min(1, 'Say what the campaign is for.').max(4000, 'Keep this under 4,000 characters.'),
    contentUrl: httpsUrl('Paste a full link that starts with https://.'),
    platforms: z.array(z.enum(PLATFORM_KEYS as [Platform, ...Platform[]])).min(1, 'Choose at least one platform.'),
    budgetCents: z.string().transform((v, ctx) => {
      const r = parseDollarsToCents(v)
      if (!r.ok) {
        ctx.addIssue({ code: 'custom', message: r.message })
        return z.NEVER
      }
      if (r.cents < minBudgetCents) {
        ctx.addIssue({ code: 'custom', message: `The smallest budget is ${dollarsLabel(minBudgetCents)}.` })
        return z.NEVER
      }
      return r.cents
    }),
    rateCentsPer1000: z.string().transform((v, ctx) => {
      if (v.trim() === '') return null
      const r = parseDollarsToCents(v)
      if (!r.ok) {
        ctx.addIssue({ code: 'custom', message: r.message })
        return z.NEVER
      }
      if (r.cents <= 0 || r.cents > MAX_RATE_CENTS) {
        ctx.addIssue({ code: 'custom', message: 'Enter a rate between $0.01 and $1,000.' })
        return z.NEVER
      }
      return r.cents
    }),
  })
}

/** The done-for-you application form. */
export const largeFormSchema = z.object({
  company: z.string().trim().min(1, 'Enter your company or brand.').max(200, 'Keep this under 200 characters.'),
  goal: z
    .string()
    .trim()
    .min(1, 'Say what you want the campaign to do.')
    .max(2000, 'Keep this under 2,000 characters.'),
  budgetRange: z.string().trim().min(1, 'Give a budget range.').max(200, 'Keep this under 200 characters.'),
  contact: z
    .string()
    .trim()
    .min(1, 'Add a phone number or another way to reach you.')
    .max(200, 'Keep this under 200 characters.'),
  link: z.union([z.literal(''), httpsUrl('Paste a full link that starts with https://.')]),
})

/** "$500" for whole dollars, "$500.50" otherwise. Whole cents in, string maths only. */
export function dollarsLabel(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new Error('Money must be whole cents')
  const whole = Math.floor(cents / 100).toLocaleString('en-US')
  return cents % 100 === 0 ? `$${whole}` : `$${whole}.${String(cents % 100).padStart(2, '0')}`
}

/** 2000 -> "20%", 1250 -> "12.5%". */
export function percentLabel(bps: number): string {
  const frac = String(bps % 100)
    .padStart(2, '0')
    .replace(/0+$/, '')
  return `${Math.floor(bps / 100)}${frac ? `.${frac}` : ''}%`
}

/** The first message per field from a zod error. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of error.issues) out[String(i.path[0] ?? 'form')] ??= i.message
  return out
}

/** "Budget $X. Platform fee (20%) $Y. Paid to clippers $Z.", from the same split the server saves. */
export function splitLine(budgetCents: number, feeBps: number, minCents: number): string | null {
  try {
    const s = splitMemberBudget(budgetCents, feeBps, minCents)
    return `Budget ${dollarsLabel(budgetCents)}. Platform fee (${percentLabel(feeBps)}) ${dollarsLabel(s.feeCents)}. Paid to clippers ${dollarsLabel(s.creatorBudgetCents)}.`
  } catch {
    return null
  }
}
