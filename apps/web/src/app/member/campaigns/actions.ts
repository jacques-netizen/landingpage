'use server'

import { db, getSettings } from '@mde/db'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { campaignFormSchema, fieldErrors, largeFormSchema } from '@/member/campaign-requests'
import { requireMember } from '@/server/member'
import { campaignCardPaymentEnabled, createCampaignCheckoutUrl, manageBillingUrl } from '@/server/member-billing'
import { createLargeApplication, createSelfServeRequest, getMyRequest } from '@/server/member-campaigns'
import { rateLimit } from '@/server/rate-limit'

export type FormState = { error?: string; fields?: Record<string, string>; values?: Record<string, string | string[]> }

const TOO_MANY = 'Too many tries in a short time. Wait a few minutes and try again.'
const isId = z.uuid()

/** Saves a member's own campaign as waiting for payment, with the fee from today's settings. */
export async function createCampaignAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { viewer } = await requireMember('/member/campaigns/new')
  if (!(await rateLimit(`member-campaign-new:${viewer.id}`, 10, 3600))) return { error: TOO_MANY }
  const settings = await getSettings(db())
  const values = {
    title: String(form.get('title') ?? '').slice(0, 200),
    brief: String(form.get('brief') ?? '').slice(0, 5000),
    contentUrl: String(form.get('contentUrl') ?? '').slice(0, 600),
    platforms: form.getAll('platforms').map(String).slice(0, 8),
    budget: String(form.get('budget') ?? '').slice(0, 40),
    rate: String(form.get('rate') ?? '').slice(0, 40),
  }
  const parsed = campaignFormSchema(settings.member_campaign_min_cents).safeParse({
    ...values,
    budgetCents: values.budget,
    rateCentsPer1000: values.rate,
  })
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values }
  let id: string
  try {
    id = (await createSelfServeRequest(db(), viewer.id, parsed.data)).id
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', msg: 'member campaign save failed', err: String(e) }))
    return { error: 'Your campaign was not saved. Check your connection and try again.', values }
  }
  redirect(`/member/campaigns/${id}?saved=1`)
}

/** A done-for-you application. Staff are told and get in touch. */
export async function applyLargeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { viewer } = await requireMember('/member/campaigns/large')
  if (!(await rateLimit(`member-campaign-large:${viewer.id}`, 5, 3600))) return { error: TOO_MANY }
  const values = {
    company: String(form.get('company') ?? '').slice(0, 300),
    goal: String(form.get('goal') ?? '').slice(0, 3000),
    budgetRange: String(form.get('budgetRange') ?? '').slice(0, 300),
    contact: String(form.get('contact') ?? '').slice(0, 300),
    link: String(form.get('link') ?? '')
      .trim()
      .slice(0, 600),
  }
  const parsed = largeFormSchema.safeParse(values)
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values }
  let id: string
  try {
    id = (await createLargeApplication(db(), viewer.id, parsed.data)).id
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', msg: 'member large application failed', err: String(e) }))
    return { error: 'Your application was not sent. Check your connection and try again.', values }
  }
  redirect(`/member/campaigns/${id}?sent=1`)
}

/** Opens Whop's checkout for exactly this campaign's budget. */
export async function payCampaignAction(_prev: FormState, form: FormData): Promise<FormState> {
  const id = isId.safeParse(form.get('id'))
  if (!id.success) return { error: 'That campaign could not be found.' }
  const { viewer } = await requireMember(`/member/campaigns/${id.data}`)
  if (!(await rateLimit(`member-campaign-pay:${viewer.id}`, 20, 3600))) return { error: TOO_MANY }
  const r = await getMyRequest(db(), viewer.id, id.data)
  if (!r || r.kind !== 'self_serve') return { error: 'That campaign could not be found.' }
  if (r.status !== 'awaiting_payment') return { error: 'This campaign is not waiting for payment.' }
  if (!campaignCardPaymentEnabled())
    return { error: 'Card payment is not switched on yet. The team will send you an invoice.' }
  let url: string
  try {
    url = await createCampaignCheckoutUrl({ id: r.id, userId: viewer.id, budgetCents: r.budgetCents })
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', msg: 'member campaign checkout failed', err: String(e) }))
    return { error: 'The checkout did not open. Nothing was charged. Try again in a moment.' }
  }
  redirect(url)
}

/** Sends a member who pays through Whop to Whop's own billing page. */
export async function manageBillingAction(_prev: FormState, _form: FormData): Promise<FormState> {
  const { viewer } = await requireMember('/member/campaigns')
  if (!(await rateLimit(`member-billing:${viewer.id}`, 20, 3600))) return { error: TOO_MANY }
  let url: string | null
  try {
    url = await manageBillingUrl(viewer.id)
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', msg: 'manage billing failed', err: String(e) }))
    return { error: 'Your billing page did not open. Try again in a moment.' }
  }
  if (!url) return { error: 'There is no card billing on your membership.' }
  redirect(url)
}
