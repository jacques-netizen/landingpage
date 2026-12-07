'use server'

import { z } from 'zod'
import { getAnswerBlock } from '@/member/modules/catalog'
import { requireMember } from '@/server/member'
import { ANSWER_MAX, AnswerInputError, saveAnswer } from '@/server/member-answers'
import { rateLimit } from '@/server/rate-limit'

// Saves one worksheet answer, template blank or checklist tick for the signed-in member (owner,
// 2026-12-07). Called by the autosaving fields in the lesson reader.

export type SaveAnswerResult = { ok: true } | { ok: false; error: string }

const Input = z.object({
  key: z
    .string()
    .max(300)
    .regex(/^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/),
  field: z.string().regex(/^(0|[1-9]\d{0,3})$/),
  value: z.string().max(ANSWER_MAX),
})

export async function saveMemberAnswer(input: {
  key: string
  field: string
  value: string
}): Promise<SaveAnswerResult> {
  const parsed = Input.safeParse(input)
  if (!parsed.success) {
    const long = typeof input?.value === 'string' && input.value.length > ANSWER_MAX
    return {
      ok: false,
      error: long
        ? `This answer is too long. Keep it under ${ANSWER_MAX.toLocaleString('en-US')} characters.`
        : 'That could not be saved.',
    }
  }
  const { key, field, value } = parsed.data
  const block = getAnswerBlock(key)
  if (!block) return { ok: false, error: 'That could not be saved.' }
  const { viewer } = await requireMember(`/member/modules/${block.lesson.key}`)
  // Typing autosaves after a pause, so a busy minute stays well under these.
  if (
    !(await rateLimit(`answers:min:${viewer.id}`, 90, 60)) ||
    !(await rateLimit(`answers:hour:${viewer.id}`, 1500, 3600))
  )
    return { ok: false, error: 'Too many saves in a short time. Wait a moment; your text is still here.' }
  try {
    const result = await saveAnswer(viewer.id, key, field, value)
    if (result === 'limit')
      return { ok: false, error: 'You have saved the most answers this module allows. Clear some to add more.' }
    return { ok: true }
  } catch (err) {
    if (err instanceof AnswerInputError) return { ok: false, error: 'That could not be saved.' }
    return { ok: false, error: 'Could not save. Check your connection; your text is still here.' }
  }
}
