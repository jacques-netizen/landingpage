'use server'

import { db, tables } from '@mde/db'
import { AccountError, staffMoveAccount, staffUnlinkAccount } from '@mde/platforms'
import { sql } from 'drizzle-orm'
import { sendStaffMessage, StaffMessageError } from '@mde/notifications'
import { issueWarning, ReviewError, setStaffNotes, setSuspended } from '@mde/review'
import { revalidatePath } from 'next/cache'
import { requireStaff } from '@/server/guard'
import type { MessageState } from '../../_components/message-form'

export type CreatorFormState = { error?: string; ok?: string }

const done = (id: string, ok: string): CreatorFormState => {
  revalidatePath(`/admin/creators/${id}`)
  return { ok }
}

async function run(fn: () => Promise<CreatorFormState>): Promise<CreatorFormState> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof ReviewError) return { error: e.message }
    throw e
  }
}

export async function warnAction(id: string, _p: CreatorFormState, form: FormData): Promise<CreatorFormState> {
  const viewer = await requireStaff('staff', `/admin/creators/${id}`)
  return run(async () => {
    const r = await issueWarning(db(), viewer.id, id, {
      reasonCode: String(form.get('reasonCode') ?? ''),
      note: String(form.get('note') ?? ''),
    })
    return done(
      id,
      r.suggestSuspension
        ? `Warning sent. ${r.strikes} active strikes: consider suspending this creator.`
        : `Warning sent. ${r.strikes} active ${r.strikes === 1 ? 'strike' : 'strikes'}.`,
    )
  })
}

export async function suspendAction(id: string, _p: CreatorFormState, form: FormData): Promise<CreatorFormState> {
  const viewer = await requireStaff('admin', `/admin/creators/${id}`)
  const suspend = form.get('intent') === 'suspend'
  return run(async () => {
    await setSuspended(db(), viewer.id, id, suspend, String(form.get('reason') ?? ''))
    return done(id, suspend ? 'Suspended. They cannot submit posts or withdraw.' : 'Restored.')
  })
}

export async function notesAction(id: string, _p: CreatorFormState, form: FormData): Promise<CreatorFormState> {
  const viewer = await requireStaff('staff', `/admin/creators/${id}`)
  return run(async () => {
    await setStaffNotes(db(), viewer.id, id, String(form.get('notes') ?? ''))
    return done(id, 'Notes saved.')
  })
}

/** A message to this clipper, in the app and by email, without a warning or strike (owner, 2026-11-10). */
export async function messageAction(id: string, _p: MessageState, form: FormData): Promise<MessageState> {
  const viewer = await requireStaff('staff', `/admin/creators/${id}`)
  try {
    const sent = await sendStaffMessage(db(), viewer.id, [id], {
      title: String(form.get('title') ?? ''),
      body: String(form.get('body') ?? ''),
    })
    if (!sent) return { error: 'This account is closed, so the message was not sent.' }
    return { ok: 'Message sent.', sent }
  } catch (e) {
    if (e instanceof StaffMessageError) return { error: e.message }
    throw e
  }
}

/**
 * Ban from the top of the clipper's page (owner's team list, 2026-12-09: "a ban option on a clipper's
 * profile page, available as soon as the profile is opened"). A ban is a suspension: they cannot submit
 * posts or withdraw. The reason is optional here. Admins only; audited.
 */
export async function banAction(id: string, _p: CreatorFormState, form: FormData): Promise<CreatorFormState> {
  const viewer = await requireStaff('admin', `/admin/creators/${id}`)
  const ban = form.get('intent') !== 'unban'
  const reason =
    String(form.get('reason') ?? '')
      .slice(0, 500)
      .trim() || (ban ? 'Banned by staff' : 'Unbanned by staff')
  return run(async () => {
    await setSuspended(db(), viewer.id, id, ban, reason)
    return done(id, ban ? 'Banned. They cannot submit posts or withdraw.' : 'Unbanned.')
  })
}

/** Unlink one of this clipper's accounts (Kymen, 2026-12-12). Staff; audited. */
export async function unlinkAccountAction(
  id: string,
  accountId: string,
  _p: CreatorFormState,
  _form: FormData,
): Promise<CreatorFormState> {
  const viewer = await requireStaff('staff', `/admin/creators/${id}`)
  try {
    const row = await staffUnlinkAccount(db(), viewer.id, accountId)
    return done(id, `Unlinked @${row.handle}. It can now be linked again.`)
  } catch (e) {
    if (e instanceof AccountError) return { error: e.message }
    throw e
  }
}

/** Move one of this clipper's accounts to another clipper, found by username or email (Kymen, 2026-12-12). */
export async function moveAccountAction(
  id: string,
  accountId: string,
  _p: CreatorFormState,
  form: FormData,
): Promise<CreatorFormState> {
  const viewer = await requireStaff('staff', `/admin/creators/${id}`)
  const who = String(form.get('to') ?? '')
    .trim()
    .replace(/^@/, '')
  if (!who) return { error: 'Enter the username or email of the clipper to move it to.' }
  const [target] = await db()
    .select({ id: tables.users.id, username: tables.users.username, email: tables.users.email })
    .from(tables.users)
    .where(who.includes('@') ? sql`email = ${who}` : sql`username = ${who}`)
  if (!target) return { error: `No clipper found for ${who}.` }
  try {
    const row = await staffMoveAccount(db(), viewer.id, accountId, target.id)
    revalidatePath(`/admin/creators/${target.id}`)
    return done(id, `Moved @${row.handle} to ${target.username ? `@${target.username}` : target.email}.`)
  } catch (e) {
    if (e instanceof AccountError) return { error: e.message }
    throw e
  }
}
