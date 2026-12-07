'use server'

import { db } from '@mde/db'
import { revalidatePath } from 'next/cache'
import { requireStaff } from '@/server/guard'
import { isId } from '@/server/input'
import {
  cancelCall,
  CallInputError,
  createCall,
  editCall,
  parseCallForm,
  type CallFieldErrors,
} from '@/server/member-calls'
import { rateLimit } from '@/server/rate-limit'

export type CallFormState = {
  error?: string
  ok?: string
  fields?: CallFieldErrors
  values?: Record<string, string>
  /** Bumped on success so the add form clears. */
  done?: number
}

const TOO_MANY = 'Too many changes in a short time. Wait a moment and try again.'
const KEYS = ['title', 'description', 'date', 'time', 'zone', 'duration', 'joinUrl'] as const

function readForm(form: FormData) {
  const v = {} as Record<(typeof KEYS)[number], string>
  for (const k of KEYS) v[k] = String(form.get(k) ?? '').slice(0, k === 'description' ? 4000 : 600)
  return v
}

function refresh(id?: string) {
  revalidatePath('/admin/calls')
  if (id) revalidatePath(`/admin/calls/${id}`)
  revalidatePath('/member/calls')
  revalidatePath('/member')
}

/** Admin and finance: add a member call. Audited. Nobody is emailed. */
export async function createCallAction(_prev: CallFormState, form: FormData): Promise<CallFormState> {
  const viewer = await requireStaff('money', '/admin/calls')
  if (!(await rateLimit(`member-calls-admin:${viewer.id}`, 120, 3600))) return { error: TOO_MANY }
  const values = readForm(form)
  const p = parseCallForm({ ...values })
  if (!p.ok) return { fields: p.fields, values }
  try {
    await createCall(db(), viewer.id, p.data)
  } catch (e) {
    if (e instanceof CallInputError) return { fields: { date: e.message }, values }
    throw e
  }
  refresh()
  return { ok: 'Call added. Members can see it on their Calls page.', done: Date.now() }
}

/** Admin and finance: change a call. Audited. */
export async function editCallAction(_prev: CallFormState, form: FormData): Promise<CallFormState> {
  const id = form.get('id')
  const viewer = await requireStaff('money', '/admin/calls')
  if (!isId(id)) return { error: 'That call could not be found.' }
  if (!(await rateLimit(`member-calls-admin:${viewer.id}`, 120, 3600))) return { error: TOO_MANY }
  const values = readForm(form)
  const p = parseCallForm({ ...values })
  if (!p.ok) return { fields: p.fields, values }
  try {
    await editCall(db(), viewer.id, id, p.data)
  } catch (e) {
    if (e instanceof CallInputError) return { error: e.message, values }
    throw e
  }
  refresh(id)
  return { ok: 'Saved.', values }
}

/** Admin and finance: cancel a call. Members see it as cancelled. Audited. */
export async function cancelCallAction(id: unknown): Promise<{ error?: string; ok?: string }> {
  const viewer = await requireStaff('money', '/admin/calls')
  if (!isId(id)) return { error: 'That call could not be found.' }
  if (!(await rateLimit(`member-calls-admin:${viewer.id}`, 120, 3600))) return { error: TOO_MANY }
  try {
    await cancelCall(db(), viewer.id, id)
  } catch (e) {
    if (e instanceof CallInputError) return { error: e.message }
    throw e
  }
  refresh(id)
  return { ok: 'Call cancelled.' }
}
