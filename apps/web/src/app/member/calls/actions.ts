'use server'

import { db } from '@mde/db'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireMember } from '@/server/member'
import { setRsvp } from '@/server/member-calls'
import { rateLimit } from '@/server/rate-limit'

export type RsvpState = { error?: string; ok?: string }

const rsvpSchema = z.object({ id: z.uuid(), status: z.enum(['going', 'not_going']) })

const MESSAGES = {
  not_found: 'That call could not be found.',
  cancelled: 'This call was cancelled.',
  closed: 'This call has already started, so your answer can no longer change.',
} as const

/** A member says they are joining a call, or that they cannot make it. Always the member's own answer. */
export async function rsvpAction(_prev: RsvpState, form: FormData): Promise<RsvpState> {
  const { viewer } = await requireMember('/member/calls')
  const parsed = rsvpSchema.safeParse({ id: form.get('id'), status: form.get('status') })
  if (!parsed.success) return { error: MESSAGES.not_found }
  if (!(await rateLimit(`member-call-rsvp:${viewer.id}`, 60, 3600)))
    return { error: 'Too many tries in a short time. Wait a few minutes and try again.' }
  let result
  try {
    result = await setRsvp(db(), viewer.id, parsed.data.id, parsed.data.status)
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', msg: 'member call rsvp failed', err: String(e) }))
    return { error: 'Your answer was not saved. Check your connection and try again.' }
  }
  if (result !== 'saved') return { error: MESSAGES[result] }
  revalidatePath('/member/calls')
  revalidatePath('/member')
  return { ok: parsed.data.status === 'going' ? 'You are joining this call.' : 'Saved. You cannot make this call.' }
}
