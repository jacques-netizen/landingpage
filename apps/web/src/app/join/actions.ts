'use server'

import { redirect } from 'next/navigation'
import { clientIp } from '@/server/client-ip'
import { getMembership, membershipIsActive } from '@/server/member'
import { createMembershipCheckoutUrl, membershipCheckoutEnabled } from '@/server/member-billing'
import { rateLimit } from '@/server/rate-limit'
import { getViewer } from '@/server/viewer'

export type CheckoutState = { error?: string }

const TOO_MANY = 'Too many tries. Wait a few minutes and try again.'

/**
 * The Join button on /join: sends a signed-in person without a membership to Whop's checkout. Limited
 * per person and per address. Members go straight to the member area.
 */
export async function startMembershipCheckout(_prev: CheckoutState, _form: FormData): Promise<CheckoutState> {
  const viewer = await getViewer()
  if (!viewer) redirect('/sign-in?next=/join')
  if (!(await rateLimit(`join-checkout:ip:${await clientIp()}`, 30, 600))) return { error: TOO_MANY }
  if (!(await rateLimit(`join-checkout:${viewer.id}`, 10, 600))) return { error: TOO_MANY }
  if (membershipIsActive(await getMembership(viewer.id))) redirect('/member')
  if (!membershipCheckoutEnabled()) return { error: 'Paying online is not open. Email the team and they will add you.' }
  let url: string
  try {
    url = await createMembershipCheckoutUrl({ id: viewer.id, email: viewer.email })
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', msg: 'membership checkout failed', err: String(e) }))
    return { error: 'The checkout did not open. Nothing was charged. Try again in a moment.' }
  }
  redirect(url)
}
