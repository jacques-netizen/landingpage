'use server'

import { db } from '@mde/db'
import { revalidatePath } from 'next/cache'
import { requireStaff } from '@/server/guard'
import { isId } from '@/server/input'
import { grantMembership, MemberAdminError, removeMembership } from '@/server/members-admin'

export type MemberAdminState = { error?: string; ok?: string }

/** Admin and finance: add a member by the email of their existing account. Audited, and the member is told. */
export async function addMemberAction(_prev: MemberAdminState, form: FormData): Promise<MemberAdminState> {
  const viewer = await requireStaff('money', '/admin/members')
  try {
    const { email } = await grantMembership(db(), viewer.id, { email: form.get('email'), note: form.get('note') })
    revalidatePath('/admin/members')
    return { ok: `Added. ${email} can open the member area now; we told them in the app and by email.` }
  } catch (e) {
    if (e instanceof MemberAdminError) return { error: e.message }
    throw e
  }
}

/** Admin and finance: end a membership. Audited, and the member is told. */
export async function removeMemberAction(userId: unknown): Promise<MemberAdminState> {
  const viewer = await requireStaff('money', '/admin/members')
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
