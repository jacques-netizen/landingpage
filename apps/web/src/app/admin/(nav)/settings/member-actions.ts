'use server'

import { db, getSettings, updateSetting } from '@mde/db'
import { parseDollarsToCents } from '@mde/money/dollars'
import { revalidatePath } from 'next/cache'
import { percentToBps } from '@/member/progress'
import { requireStaff } from '@/server/guard'
import { rateLimit } from '@/server/rate-limit'

export type MemberSettingsState = { error?: string; ok?: string }

/**
 * Admin only: the membership price, the smallest member campaign budget and the company's share of it.
 * Dollars are read as whole cents with string maths; the share is a percentage with up to two decimals,
 * stored as basis points. Each setting that changes is audited by updateSetting.
 */
export async function saveMemberSettingsAction(
  _prev: MemberSettingsState,
  form: FormData,
): Promise<MemberSettingsState> {
  const viewer = await requireStaff('admin', '/admin/settings')
  if (!(await rateLimit(`member-settings:${viewer.id}`, 120, 3600)))
    return { error: 'Too many changes in a short time. Wait a moment and try again.' }
  const price = parseDollarsToCents(String(form.get('price') ?? ''))
  if (!price.ok || price.cents <= 0) return { error: 'Enter the monthly price in dollars, like 50.' }
  const min = parseDollarsToCents(String(form.get('min') ?? ''))
  if (!min.ok || min.cents <= 0) return { error: 'Enter the smallest campaign budget in dollars, like 500.' }
  const fee = percentToBps(String(form.get('fee') ?? ''))
  if (fee === null) return { error: 'Enter the company share as a percentage from 0 to 100, like 20.' }
  const d = db()
  const now = await getSettings(d)
  if (now.member_price_cents !== price.cents) await updateSetting(d, viewer.id, 'member_price_cents', price.cents)
  if (now.member_campaign_min_cents !== min.cents)
    await updateSetting(d, viewer.id, 'member_campaign_min_cents', min.cents)
  if (now.member_campaign_fee_bps !== fee) await updateSetting(d, viewer.id, 'member_campaign_fee_bps', fee)
  revalidatePath('/admin/settings')
  return { ok: 'Saved.' }
}
