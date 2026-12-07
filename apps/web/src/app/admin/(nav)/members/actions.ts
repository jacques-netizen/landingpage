'use server'

import { db } from '@mde/db'
import { revalidatePath } from 'next/cache'
import { requireStaff } from '@/server/guard'
import { rateLimit } from '@/server/rate-limit'
import { isId } from '@/server/input'
import { grantMembership, MemberAdminError, removeMembership } from '@/server/members-admin'

export type MemberAdminState = { error?: string; ok?: string }

/** Admin and finance: add a member by email, making their account if they have none. Audited, and they are told. */
export async function addMemberAction(_prev: MemberAdminState, form: FormData): Promise<MemberAdminState> {
  const viewer = await requireStaff('money', '/admin/members')
  if (!(await rateLimit(`members-admin:${viewer.id}`, 120, 3600)))
    return { error: 'Too many changes in a short time. Wait a moment and try again.' }
  try {
    const { created } = await grantMembership(db(), viewer.id, { email: form.get('email'), note: form.get('note') })
    revalidatePath('/admin/members')
    return {
      ok: created
        ? 'Added and account created. They have been emailed how to sign in.'
        : 'Added. They already had an account.',
    }
  } catch (e) {
    if (e instanceof MemberAdminError) return { error: e.message }
    throw e
  }
}

/** Admin and finance: end a membership. Audited, and the member is told. */
export async function removeMemberAction(userId: unknown): Promise<MemberAdminState> {
  const viewer = await requireStaff('money', '/admin/members')
  if (!(await rateLimit(`members-admin:${viewer.id}`, 120, 3600)))
    return { error: 'Too many changes in a short time. Wait a moment and try again.' }
  if (!isId(userId)) return { error: 'This person is not a member.' }
  try {
    await removeMembership(db(), viewer.id, userId)
  } catch (e) {
    if (e instanceof MemberAdminError) return { error: e.message }
    throw e
  }
  revalidatePath('/admin/members')
  return { ok: 'Removed.' }
}
