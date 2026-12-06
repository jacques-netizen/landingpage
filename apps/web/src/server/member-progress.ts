import 'server-only'
import { db, tables } from '@mde/db'
import { and, eq } from 'drizzle-orm'
import { getLessonByKey } from '@/member/modules/catalog'

// Which member lessons are done (owner, 2026-12-06). One row per finished lesson in lesson_progress,
// keyed "module/lesson". Rows for lessons that were later removed stay and are simply not counted.

export async function getProgress(userId: string): Promise<Set<string>> {
  const rows = await db()
    .select({ key: tables.lessonProgress.lessonKey })
    .from(tables.lessonProgress)
    .where(eq(tables.lessonProgress.userId, userId))
  return new Set(rows.map((r) => r.key))
}

/** Marks a lesson done or not done. Unknown lesson keys are refused. */
export async function markLesson(userId: string, key: string, done: boolean): Promise<void> {
  if (!getLessonByKey(key)) throw new Error(`Unknown lesson ${key}`)
  const t = tables.lessonProgress
  if (done) await db().insert(t).values({ userId, lessonKey: key }).onConflictDoNothing()
  else
    await db()
      .delete(t)
      .where(and(eq(t.userId, userId), eq(t.lessonKey, key)))
}
