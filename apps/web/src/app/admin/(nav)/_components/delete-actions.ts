'use server'

import { db, tables } from '@mde/db'
import { deleteAppeal, deleteSubmission, ReviewError } from '@mde/review'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireStaff } from '@/server/guard'
import { isId } from '@/server/input'

export type DeleteResult = { error?: string }

/** Delete an appeal (owner's team list, 2026-12-09). Admins only; audited in the review package. */
export async function deleteAppealAction(id: string): Promise<DeleteResult> {
  if (!isId(id)) return { error: 'This appeal does not exist.' }
  const viewer = await requireStaff('admin', `/admin/appeals/${id}`)
  try {
    await deleteAppeal(db(), viewer.id, id)
  } catch (e) {
    if (e instanceof ReviewError) return { error: e.message }
    throw e
  }
  revalidatePath('/admin/appeals')
  redirect('/admin/appeals')
}

/**
 * Delete a submission from its own page (owner's team list, 2026-12-09). Admins only. What it earned is
 * returned to the campaign budget first; a post already paid out stays on the books. Audited.
 */
export async function deleteSubmissionAction(id: string): Promise<DeleteResult> {
  if (!isId(id)) return { error: 'This post does not exist.' }
  const viewer = await requireStaff('admin', `/admin/submissions/${id}`)
  const [s] = await db()
    .select({ campaignId: tables.submissions.campaignId })
    .from(tables.submissions)
    .where(eq(tables.submissions.id, id))
  if (!s) return { error: 'This post does not exist.' }
  try {
    await deleteSubmission(db(), viewer.id, id)
  } catch (e) {
    if (e instanceof ReviewError) return { error: e.message }
    throw e
  }
  revalidatePath(`/admin/campaigns/${s.campaignId}`)
  redirect(`/admin/campaigns/${s.campaignId}?tab=clips`)
}
