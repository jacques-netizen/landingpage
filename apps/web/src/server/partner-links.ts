import 'server-only'
import { db, tables, writeAudit } from '@mde/db'
import { and, eq, isNull, sql } from 'drizzle-orm'

// Partner links (owner, 2026-12-21: "set up a referral link system", for communities like ClipLaunch that
// push our campaigns to their clippers). Tracking only (owner's choice): no money moves, clippers keep
// what they earn, and the partner is paid by us outside the platform. A link is for a partner in general,
// or for one campaign. The link is /p/<code>; it remembers the code in a cookie for 30 days, and the
// sign-up and any campaign join after it record the link. An account or a campaign join keeps the first
// link it came through.

export const PARTNER_COOKIE = 'mde_partner'
export const PARTNER_COOKIE_DAYS = 30
const CODE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/

/** A valid-looking code from a link or cookie, lower-cased; anything else is ignored. */
export function cleanPartnerCode(raw: string | null | undefined) {
  const c = (raw ?? '').trim().toLowerCase()
  return CODE.test(c) ? c : null
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/g, '')

export class PartnerLinkError extends Error {}

/** Make a link. The code is the one asked for, else the partner's name (and the campaign's), made unique. */
export async function createPartnerLink(
  actorId: string,
  i: { partner: string; campaignId: string | null; code?: string | null },
) {
  const partner = i.partner.trim().slice(0, 80)
  if (!partner) throw new PartnerLinkError('Give the partner a name.')
  const d = db()
  let campaignTitle: string | null = null
  if (i.campaignId) {
    const [c] = await d
      .select({ title: tables.campaigns.title })
      .from(tables.campaigns)
      .where(eq(tables.campaigns.id, i.campaignId))
    if (!c) throw new PartnerLinkError('That campaign does not exist.')
    campaignTitle = c.title
  }
  const asked = i.code?.trim() ? cleanPartnerCode(i.code) : null
  if (i.code?.trim() && !asked) throw new PartnerLinkError('Use 3 to 40 letters, numbers or dashes for the link name.')
  const base =
    asked ?? ([slug(partner), campaignTitle ? slug(campaignTitle) : ''].filter(Boolean).join('-') || 'partner')
  const candidates = asked ? [asked] : [base, ...Array.from({ length: 8 }, (_, n) => `${base}-${n + 2}`)]
  for (const code of candidates) {
    if (!cleanPartnerCode(code)) continue
    const made = await d.transaction(async (tx) => {
      const [row] = await tx
        .insert(tables.partnerLinks)
        .values({ partner, code, campaignId: i.campaignId, createdBy: actorId })
        .onConflictDoNothing()
        .returning()
      if (!row) return null
      await writeAudit(tx, {
        actorId,
        action: 'partner_link.create',
        entity: 'partner_link',
        entityId: row.id,
        after: { partner, code, campaignId: i.campaignId },
      })
      return row
    })
    if (made) return made
  }
  throw new PartnerLinkError(asked ? 'That link name is taken. Try another.' : 'Could not make a link name.')
}

/** Stop a link counting new sign-ups and joins. What it already brought in stays counted. */
export async function archivePartnerLink(actorId: string, id: string) {
  return db().transaction(async (tx) => {
    const [row] = await tx
      .update(tables.partnerLinks)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(tables.partnerLinks.id, id), isNull(tables.partnerLinks.archivedAt)))
      .returning()
    if (!row) return false
    await writeAudit(tx, {
      actorId,
      action: 'partner_link.archive',
      entity: 'partner_link',
      entityId: id,
      before: { archivedAt: null },
      after: { archivedAt: row.archivedAt },
    })
    return true
  })
}

/** The live link with this code, if any. */
export async function activePartnerLink(rawCode: string | null | undefined) {
  const code = cleanPartnerCode(rawCode)
  if (!code) return null
  const [row] = await db()
    .select()
    .from(tables.partnerLinks)
    .where(and(eq(tables.partnerLinks.code, code), isNull(tables.partnerLinks.archivedAt)))
  return row ?? null
}

/** At sign-up: record the partner link the account came through. Never changes one already recorded. */
export async function recordPartnerSignup(userId: string, rawCode: string | null | undefined) {
  const link = await activePartnerLink(rawCode)
  if (!link) return false
  const [set] = await db()
    .update(tables.users)
    .set({ partnerLinkId: link.id })
    .where(and(eq(tables.users.id, userId), isNull(tables.users.partnerLinkId)))
    .returning({ id: tables.users.id })
  return !!set
}

/** At a campaign join: the link to record, when it is a general link or this campaign's. */
export async function partnerLinkForJoin(rawCode: string | null | undefined, campaignId: string) {
  const link = await activePartnerLink(rawCode)
  if (!link) return null
  return !link.campaignId || link.campaignId === campaignId ? link.id : null
}

export type PartnerLinkRow = {
  id: string
  partner: string
  code: string
  campaignId: string | null
  campaignTitle: string | null
  archivedAt: Date | null
  createdAt: Date
  signUps: number
  joins: number
  clippers: number
  posts: number
  approvedPosts: number
  views: number
  earnedCents: number
}

/**
 * Every link with what it brought in. A campaign link counts the clippers who joined that campaign
 * through it, and their posts there. A general link counts the clippers who signed up or joined any
 * campaign through it, and their posts in the campaigns they joined through it, plus every post of the
 * clippers who signed up through it. Views are the views that count; earnings are what those posts earned.
 */
export async function partnerLinkStats(): Promise<PartnerLinkRow[]> {
  const rows = await db().execute<{
    id: string
    partner: string
    code: string
    campaign_id: string | null
    campaign_title: string | null
    archived_at: Date | null
    created_at: Date
    sign_ups: string
    joins: string
    clippers: string
    posts: string
    approved_posts: string
    views: string
    earned_cents: string
  }>(sql`
    with pairs as (
      -- (link, clipper, campaign or every campaign) that the link brought in
      select m.partner_link_id as link_id, m.creator_id, m.campaign_id from campaign_members m
        where m.partner_link_id is not null
      union
      select u.partner_link_id, u.id, null::uuid from users u where u.partner_link_id is not null
    ),
    posts as (
      select distinct p.link_id, s.id, s.state, s.counted_views, s.earned_cents
      from pairs p join submissions s on s.creator_id = p.creator_id
        and (p.campaign_id is null or s.campaign_id = p.campaign_id)
    )
    select l.id, l.partner, l.code, l.campaign_id, c.title as campaign_title, l.archived_at, l.created_at,
      (select count(*) from users u where u.partner_link_id = l.id) as sign_ups,
      (select count(*) from campaign_members m where m.partner_link_id = l.id) as joins,
      (select count(distinct creator_id) from pairs p where p.link_id = l.id) as clippers,
      (select count(*) from posts x where x.link_id = l.id) as posts,
      (select count(*) from posts x where x.link_id = l.id
        and x.state in ('approved', 'earning', 'final', 'paid_out')) as approved_posts,
      (select coalesce(sum(x.counted_views), 0) from posts x where x.link_id = l.id
        and x.state in ('approved', 'earning', 'final', 'paid_out')) as views,
      (select coalesce(sum(x.earned_cents), 0) from posts x where x.link_id = l.id) as earned_cents
    from partner_links l left join campaigns c on c.id = l.campaign_id
    order by l.archived_at nulls first, l.partner, l.created_at`)
  const n = (v: string) => Number(v)
  return rows.map((r) => ({
    id: r.id,
    partner: r.partner,
    code: r.code,
    campaignId: r.campaign_id,
    campaignTitle: r.campaign_title,
    archivedAt: r.archived_at ? new Date(r.archived_at) : null,
    createdAt: new Date(r.created_at),
    signUps: n(r.sign_ups),
    joins: n(r.joins),
    clippers: n(r.clippers),
    posts: n(r.posts),
    approvedPosts: n(r.approved_posts),
    views: n(r.views),
    earnedCents: n(r.earned_cents),
  }))
}
