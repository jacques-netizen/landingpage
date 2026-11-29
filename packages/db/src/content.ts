import { eq } from 'drizzle-orm'
import { writeAudit } from './audit'
import type { Db, DbOrTx } from './client'
import { settings } from './schema'

// Marketing content for the designed public pages lives in settings under `content.<page>`.
// The value is a map of text and video keys to staff-edited values. Keys that are not stored
// fall back to the approved copy from the mockups, so the layout never changes, only the words.
export const CONTENT_PAGES = ['home', 'brands', 'browse', 'wallet'] as const
export type ContentPage = (typeof CONTENT_PAGES)[number]
export type ContentOverrides = Record<string, string>

const keyFor = (page: ContentPage) => `content.${page}`

export async function getContentOverrides(d: DbOrTx, page: ContentPage): Promise<ContentOverrides> {
  const [row] = await d
    .select()
    .from(settings)
    .where(eq(settings.key, keyFor(page)))
  if (!row || typeof row.value !== 'object' || row.value === null) return {}
  const out: ContentOverrides = {}
  for (const [k, v] of Object.entries(row.value as Record<string, unknown>)) if (typeof v === 'string') out[k] = v
  return out
}

export async function updateContentOverrides(d: Db, actorId: string, page: ContentPage, next: ContentOverrides) {
  await d.transaction(async (tx) => {
    const [before] = await tx
      .select()
      .from(settings)
      .where(eq(settings.key, keyFor(page)))
      .for('update')
    await tx
      .insert(settings)
      .values({ key: keyFor(page), value: next, updatedBy: actorId })
      .onConflictDoUpdate({ target: settings.key, set: { value: next, updatedBy: actorId } })
    await writeAudit(tx, {
      actorId,
      action: 'content.update',
      entity: 'settings',
      entityId: keyFor(page),
      before: before?.value ?? {},
      after: next,
    })
  })
}

/** Takes "Nintendo" out of any staff-saved brand site wording (owner, 2026-11-29). Audited; a no-op once done. */
export async function removeNintendoFromBrandCopy(d: Db) {
  const [row] = await d
    .select()
    .from(settings)
    .where(eq(settings.key, keyFor('brands')))
  if (!row || typeof row.value !== 'object' || row.value === null) return
  const before = row.value as Record<string, unknown>
  const after: Record<string, unknown> = {}
  let changed = false
  for (const [k, v] of Object.entries(before)) {
    const next =
      typeof v === 'string' ? v.replace(/\bNintendo,\s*/gi, '').replace(/,?\s*(and\s+)?\bNintendo\b/gi, '') : v
    if (next !== v) changed = true
    after[k] = next
  }
  if (!changed) return
  await d.transaction(async (tx) => {
    await tx
      .update(settings)
      .set({ value: after })
      .where(eq(settings.key, keyFor('brands')))
    await writeAudit(tx, {
      actorId: null,
      action: 'content.update',
      entity: 'setting',
      entityId: null,
      before: { key: keyFor('brands'), value: before },
      after: { key: keyFor('brands'), value: after, reason: 'Owner, 2026-11-29: remove the Nintendo claims' },
    })
  })
}
