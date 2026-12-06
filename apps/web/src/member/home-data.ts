import 'server-only'
import { db, tables } from '@mde/db'
import { desc, eq } from 'drizzle-orm'
import { getProgress, MODULES } from './modules'
import { progressSummary, type ModuleOutline } from './progress'

// What the member home and the join page read about the modules and campaign requests. A thin wrapper
// over the modules contract (./modules: MODULES and getProgress), so these pages depend on one place.

/** The modules in their order, with their lessons. */
export function moduleOutline(): ModuleOutline[] {
  return [...MODULES]
    .sort((a, b) => a.order - b.order)
    .map((m) => ({
      slug: m.slug,
      title: m.title,
      summary: m.summary,
      lessons: m.lessons.map((l) => ({ slug: l.slug, title: l.title, summary: l.summary })),
    }))
}

export async function memberHome(userId: string) {
  const modules = moduleOutline()
  const [done, [latest]] = await Promise.all([
    getProgress(userId),
    db()
      .select({
        id: tables.memberCampaignRequests.id,
        kind: tables.memberCampaignRequests.kind,
        status: tables.memberCampaignRequests.status,
        title: tables.memberCampaignRequests.title,
        createdAt: tables.memberCampaignRequests.createdAt,
      })
      .from(tables.memberCampaignRequests)
      .where(eq(tables.memberCampaignRequests.userId, userId))
      .orderBy(desc(tables.memberCampaignRequests.createdAt))
      .limit(1),
  ])
  return { progress: progressSummary(modules, done), latest: latest ?? null }
}
