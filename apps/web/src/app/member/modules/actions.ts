'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getLessonByKey } from '@/member/modules/catalog'
import { requireMember } from '@/server/member'
import { markLesson } from '@/server/member-progress'
import { rateLimit } from '@/server/rate-limit'

export type DoneState = { error?: string }

const Input = z.object({
  key: z
    .string()
    .max(200)
    .regex(/^[a-z0-9-]+\/[a-z0-9-]+$/),
  done: z.enum(['0', '1']),
})

/** Marks a lesson done or not done for the signed-in member. Rate limited per member. */
export async function toggleLessonDone(_prev: DoneState, form: FormData): Promise<DoneState> {
  const parsed = Input.safeParse({ key: form.get('key'), done: form.get('done') })
  if (!parsed.success || !getLessonByKey(parsed.data.key)) return { error: 'That lesson could not be found.' }
  const { key, done } = parsed.data
  const { viewer } = await requireMember(`/member/modules/${key}`)
  if (!(await rateLimit(`lesson-done:${viewer.id}`, 120, 3600)))
    return { error: 'Too many changes in a short time. Please wait a moment and try again.' }
  try {
    await markLesson(viewer.id, key, done === '1')
  } catch {
    return { error: 'Could not save that. Check your connection and try again.' }
  }
  revalidatePath('/member', 'layout')
  return {}
}
