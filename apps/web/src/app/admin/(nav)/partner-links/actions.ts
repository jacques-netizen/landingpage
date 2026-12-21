'use server'

import { revalidatePath } from 'next/cache'
import { requireStaff } from '@/server/guard'
import { archivePartnerLink, createPartnerLink, PartnerLinkError } from '@/server/partner-links'

// Partner links (owner, 2026-12-21). Admins make and archive them; both are audited.

export type LinkResult = { ok: true; code: string } | { ok: false; error: string }

export async function createLinkAction(input: {
  partner: string
  campaignId: string
  code: string
}): Promise<LinkResult> {
  const viewer = await requireStaff('admin', '/admin/partner-links')
  const campaignId = /^[0-9a-f-]{36}$/i.test(String(input.campaignId ?? '')) ? String(input.campaignId) : null
  try {
    const row = await createPartnerLink(viewer.id, {
      partner: String(input.partner ?? ''),
      campaignId,
      code: String(input.code ?? ''),
    })
    revalidatePath('/admin/partner-links')
    return { ok: true, code: row.code }
  } catch (e) {
    if (e instanceof PartnerLinkError) return { ok: false, error: e.message }
    throw e
  }
}

export async function archiveLinkAction(id: string): Promise<{ ok: boolean }> {
  const viewer = await requireStaff('admin', '/admin/partner-links')
  const ok = await archivePartnerLink(viewer.id, String(id))
  revalidatePath('/admin/partner-links')
  return { ok }
}
