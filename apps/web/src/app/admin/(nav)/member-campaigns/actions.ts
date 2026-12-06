'use server'

import { db } from '@mde/db'
import { parseDollarsToCents } from '@mde/money/dollars'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireStaff } from '@/server/guard'
import {
  approveRequest,
  markContacted,
  markPaidByHand,
  markRefunded,
  MemberCampaignError,
  rejectRequest,
} from '@/server/member-campaigns'
import { rateLimit } from '@/server/rate-limit'

// Staff decisions on member campaigns (owner, 2026-12-06). Admin and finance only. Each one is audited
// in the same transaction as the change, and the member is told where it concerns them.

export type ReviewState = { error?: string; ok?: string }

const isId = z.uuid()
const KINDS = ['approve', 'reject', 'refunded', 'paid', 'contacted'] as const

export async function reviewAction(_prev: ReviewState, form: FormData): Promise<ReviewState> {
  const viewer = await requireStaff('money', '/admin/member-campaigns')
  if (!(await rateLimit(`member-campaign-admin:${viewer.id}`, 120, 3600)))
    return { error: 'Too many changes in a short time. Wait a moment and try again.' }
  const id = isId.safeParse(form.get('id'))
  const kind = z.enum(KINDS).safeParse(form.get('kind'))
  if (!id.success || !kind.success) return { error: 'That request could not be found.' }
  const note = String(form.get('note') ?? '').slice(0, 2000)
  try {
    switch (kind.data) {
      case 'approve': {
        const rate = parseDollarsToCents(String(form.get('rate') ?? '').slice(0, 40))
        if (!rate.ok || rate.cents <= 0) return { error: 'Enter the rate per 1,000 views, like 1.00.' }
        await approveRequest(db(), viewer.id, id.data, { note, rateCentsPer1000: rate.cents })
        break
      }
      case 'reject':
        await rejectRequest(db(), viewer.id, id.data, { note })
        break
      case 'refunded':
        await markRefunded(db(), viewer.id, id.data, { note })
        break
      case 'paid':
        await markPaidByHand(db(), viewer.id, id.data, { reference: String(form.get('reference') ?? '').slice(0, 400) })
        break
      case 'contacted':
        await markContacted(db(), viewer.id, id.data, { note })
        break
    }
  } catch (e) {
    if (e instanceof MemberCampaignError) return { error: e.message }
    console.error(JSON.stringify({ level: 'error', msg: 'member campaign review failed', err: String(e) }))
    return { error: 'That did not save. Nothing was changed. Try again.' }
  }
  revalidatePath('/admin/member-campaigns', 'layout')
  return { ok: 'Saved.' }
}
