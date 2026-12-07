import 'server-only'
import { db, tables } from '@mde/db'
import { and, eq, inArray, like, sql } from 'drizzle-orm'
import { getAnswerBlock } from '@/member/modules/catalog'

// What members write and tick in lessons (owner, 2026-12-07): worksheet answers, template blanks and
// checklist ticks, one row per field in member_answers. Keys come from the built content only.

/** The longest answer kept, in characters. */
export const ANSWER_MAX = 4000
/** The most saved fields one member may have in one module. */
export const ANSWERS_PER_MODULE = 400

/** Answers by block key, then by field. */
export type Answers = Record<string, Record<string, string>>

/** The member's answers for these block keys (a lesson's own blocks and the worksheets it recalls). */
export async function getAnswers(userId: string, keys: readonly string[]): Promise<Answers> {
  const out: Answers = {}
  if (!keys.length) return out
  const t = tables.memberAnswers
  const rows = await db()
    .select({ key: t.blockKey, field: t.field, value: t.value })
    .from(t)
    .where(and(eq(t.userId, userId), inArray(t.blockKey, [...keys])))
  for (const r of rows) (out[r.key] ??= {})[r.field] = r.value
  return out
}

/** One block's answers, for a recall block. */
export async function getBlockAnswers(userId: string, key: string): Promise<Record<string, string>> {
  return (await getAnswers(userId, [key]))[key] ?? {}
}

export type SaveResult = 'saved' | 'limit'

export class AnswerInputError extends Error {}

/**
 * Saves one field. An empty value (or an unticked box) deletes the row. Refuses keys that are not in the
 * built content, fields the block does not have, ticks that are not '1', and text over ANSWER_MAX.
 * Returns 'limit' when a new row would pass ANSWERS_PER_MODULE for that module.
 */
export async function saveAnswer(userId: string, key: string, field: string, value: string): Promise<SaveResult> {
  const block = getAnswerBlock(key)
  if (!block) throw new AnswerInputError(`Unknown block ${key}`)
  if (!/^(0|[1-9]\d{0,3})$/.test(field) || Number(field) >= block.asset.fields)
    throw new AnswerInputError(`Unknown field ${field} of ${key}`)
  if (value.length > ANSWER_MAX) throw new AnswerInputError('Answer too long')
  const isTick = block.asset.kind === 'checklist'
  if (isTick && value !== '' && value !== '1') throw new AnswerInputError('A tick is "1" or empty')

  const t = tables.memberAnswers
  const where = and(eq(t.userId, userId), eq(t.blockKey, key), eq(t.field, field))
  if (!value.trim()) {
    await db().delete(t).where(where)
    return 'saved'
  }
  return db().transaction(async (tx) => {
    // One member's saves for a module are counted under a lock, so two at once cannot both pass the limit.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`member-answers:${userId}:${block.module.slug}`}))`)
    const [existing] = await tx.select({ field: t.field }).from(t).where(where)
    if (!existing) {
      const [{ n }] = (await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(t)
        .where(and(eq(t.userId, userId), like(t.blockKey, `${block.module.slug}/%`)))) as [{ n: number }]
      if (n >= ANSWERS_PER_MODULE) return 'limit' as const
    }
    await tx
      .insert(t)
      .values({ userId, blockKey: key, field, value })
      .onConflictDoUpdate({ target: [t.userId, t.blockKey, t.field], set: { value, updatedAt: sql`now()` } })
    return 'saved' as const
  })
}
