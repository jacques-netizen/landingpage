// The client's campaign report (client report brief, 2026-10-12): read-only figures for one campaign,
// every number aggregated in SQL from submissions, view snapshots and the ledger. Nothing here is
// stored or edited by hand. Amounts are whole cents; views are counts from the latest snapshot per post.
import { tables, type DbOrTx } from '@mde/db'
import { eq, sql } from 'drizzle-orm'

/** Which posts count: every approved post, or only those whose payout has been paid out. */
export type ReportMode = 'all' | 'paid'
export type ReportStatus = 'approved' | 'pending' | 'rejected'
export type ReportSort = 'views' | 'newest' | 'spend'

export type ReportQuery = {
  /** Submitted on or after this UTC day. Unset: from the campaign's first post. */
  from?: Date | null
  /** Submitted on or before this UTC day. Unset: today. */
  to?: Date | null
  mode: ReportMode
  /** The "All submissions" page, from 1, 50 a page. */
  page: number
  platform?: string | null
  status?: ReportStatus | null
  /** Order of the submissions list: most views (default), newest, or most spend. */
  sort?: ReportSort | null
}

export type ReportClip = {
  id: string
  platform: string
  platformPostId: string
  handle: string
  url: string
  /** The post's picture and video file as the platform last gave them; null when it gave none. */
  thumbnail: string | null
  video: string | null
  /** Views since submission, the ones that earn; the campaign's minimum is on the report. */
  countedViews: number
  postedAt: string | null
  submittedAt: string
  status: ReportStatus
  views: number
  likes: number
  comments: number
  shares: number
  /** What the post has earned, and whether that has been paid out. */
  payoutCents: number
  payout: 'paid' | 'pending' | 'none'
  /** The budget was used up before this post's full spend (owner, 2026-11-03). */
  budgetReached: boolean
  /** The views come from a verification the creator proved, not from the scraper (owner brief, 2026-10-15). */
  verified: boolean
}

export type CampaignReport = {
  campaign: {
    title: string
    startAt: string | null
    status: 'Live' | 'Ended' | 'Not started'
    thumbnail: string | null
    rateCentsPer1000: number
    /** Counted views a post needs before it earns; 0 when there is no minimum. */
    minViewsToEarn: number
  }
  range: { from: string; to: string }
  totals: { views: number; likes: number; comments: number; shares: number; clips: number }
  viewsByDay: { day: string; views: number; clips: number }[]
  budget: {
    budgetCents: number
    spentCents: number
    paidOutCents: number
    holdCents: number
    remainingCents: number
    /** Spend over views, times 1,000, in cents. Null before any view. */
    ecpmCents: number | null
  }
  platforms: { platform: string; views: number; clips: number; spentCents: number; ecpmCents: number | null }[]
  spendByDay: { day: string; spendCents: number; clips: number }[]
  /** Clippers by what their approved posts earned, most first; share is of the campaign's spend in range. */
  accounts: { handle: string; posts: number; spentCents: number; share: number }[]
  /** Posts submitted per day per platform, for the stacked bars. */
  clipsByPlatformDay: { day: string; platform: string; clips: number }[]
  topClips: ReportClip[]
  /** Every post in range, whatever its state: "N submitted, N approved, N pending review". */
  counts: { submitted: number; approved: number; pending: number; rejected: number }
  submissions: { rows: ReportClip[]; total: number; page: number; pageSize: number }
  lastUpdated: string | null
}

export const PAGE_SIZE = 50
const APPROVED = ['approved', 'earning', 'final', 'paid_out']
const PENDING = ['checking', 'needs_review', 'needs_info', 'flagged', 'appealed']
const REJECTED = ['rejected', 'rejected_auto', 'removed']

const list = (xs: readonly string[]) =>
  sql.join(
    xs.map((x) => sql`${x}`),
    sql`, `,
  )
// Raw query rows give dates as strings; the schema gives Date objects.
const day = (d: Date | string) => new Date(d).toISOString().slice(0, 10)
const n = (v: unknown) => Number(v ?? 0)

/** The handle shown for a post: the linked account, else the one in the link, else the creator's username. */
export function handleFor(p: { handle: string | null; url: string; username: string | null; standIn?: string | null }) {
  if (p.handle) return `@${p.handle}`
  const m = p.url.match(/\/@([A-Za-z0-9._-]+)/) ?? p.url.match(/x\.com\/([A-Za-z0-9_]+)\/status/)
  if (m) return `@${m[1]}`
  if (p.username) return `@${p.username}`
  // A stand-in clipper staff added from a file (no account of their own) shows the name staff gave it.
  return p.standIn?.trim() || 'Creator'
}

const statusOf = (state: string): ReportStatus =>
  APPROVED.includes(state) ? 'approved' : REJECTED.includes(state) ? 'rejected' : 'pending'

export async function campaignReport(db: DbOrTx, campaignId: string, q: ReportQuery): Promise<CampaignReport | null> {
  const [c] = await db.select().from(tables.campaigns).where(eq(tables.campaigns.id, campaignId))
  if (!c || c.deletedAt) return null
  const counted = q.mode === 'paid' ? ['paid_out'] : APPROVED

  // The range in whole UTC days: from the first post (or the campaign's start) to today unless given.
  const [first] = await db.execute<{ first: Date | null; last: Date | null; last_snapshot: Date | null }>(sql`
    select min(s.submitted_at) as first, max(s.submitted_at) as last,
      (select max(v.taken_at) from view_snapshot_days v join submissions x on x.id = v.submission_id where x.campaign_id = ${campaignId}) as last_snapshot
    from submissions s where s.campaign_id = ${campaignId}`)
  const today = new Date()
  const fromDay = day(q.from ?? first?.first ?? c.startAt ?? c.createdAt)
  // A closed campaign's report ends on the day it closed, or on the day of the last post staff added
  // after that (owner, 2026-11-02: posts added to an ended campaign must show).
  const lastPost = first?.last ? new Date(first.last) : null
  const closedEnd = c.closedAt && lastPost && lastPost > c.closedAt ? (lastPost < today ? lastPost : today) : c.closedAt
  const toDay = day(q.to ?? (c.status === 'closed' && closedEnd && closedEnd < today ? closedEnd : today))
  const fromTs = `${fromDay}T00:00:00Z`
  const toTs = `${toDay}T23:59:59.999Z`

  // Rejected and removed posts never appear on the client's report (owner request, 2026-10-17).
  // A post the platform reports as deleted or private (missing_since set) is left out while it is not live
  // (owner's team list, 2026-12-09: "dead posts still count"); it comes back if it reappears, and is
  // removed for good after the grace period.
  const inRange = sql`s.campaign_id = ${campaignId} and s.submitted_at >= ${fromTs}::timestamptz and s.submitted_at <= ${toTs}::timestamptz
    and s.state not in (${list(REJECTED)}) and s.missing_since is null`
  // What a post was paid outside the platform: its own amount plus the campaign's flat fee per approved post.
  const outside = sql`(s.outside_paid_cents + case when s.state in (${list(APPROVED)}) then ${c.postFeeCents}::bigint else 0 end)`
  // A campaign paid per post outside the platform (owner, 2026-11-02: the Billboard campaign, "$10 a post
  // plus $3 CPM") reports each approved post at exactly that: the fee plus the campaign's rate on the
  // views the report shows for it, rounded down. It does not depend on how the post came in, and the
  // clips add up to the budget box.
  const flatFee = c.postFeeCents > 0
  // On the scraped views only: figures from a page owner's insights are for reporting and never change spend.
  const flat = sql`(case when s.state in (${list(APPROVED)}) then ${c.postFeeCents}::bigint + (coalesce(v.snap_views, 0) * ${c.rateCentsPer1000}::bigint) / 1000 else 0 end)`
  const raw = flatFee ? flat : sql`(s.earned_cents + ${outside})`
  const outsideRaw = flatFee ? flat : outside
  // Spend never passes the budget the client sees (owner, 2026-11-03). Posts take the budget in the
  // order they came in, as the platform's own budget does; once it is used up, later posts show nothing
  // spent ("Budget reached"). The cap is in the report's own units: the client sees spend at the spend
  // factor, so the budget is divided by it, rounded down, and every amount stays in whole cents.
  const capRaw = Math.floor((c.clientBudgetCents ?? c.budgetCents) / Math.max(1, c.clientSpendFactor))
  // A post's latest figures: its newest day row, raised to its page owner's insights where staff added
  // them (owner, 2026-11-19). snap_views stays the scraped figure, the only one any amount may use.
  const snap = sql`left join lateral (
      select dv.views as snap_views,
        case when pi.views is null then dv.views else greatest(coalesce(dv.views, 0), pi.views) end as views,
        case when pi.likes is null then dv.likes else greatest(coalesce(dv.likes, 0), pi.likes) end as likes,
        case when pi.comments is null then dv.comments else greatest(coalesce(dv.comments, 0), pi.comments) end as comments,
        dv.shares, pi.views as insight_views
      from (select 1) one
      left join lateral (
        select views, likes, comments, shares from view_snapshot_days x
        where x.submission_id = s.id order by x.day desc limit 1
      ) dv on true
      left join post_insights pi on pi.submission_id = s.id
    ) v on true`
  const rawRows = sql`select s.id, s.submitted_at, ${raw} as raw from submissions s ${snap}
    where s.campaign_id = ${campaignId} and s.state in (${list(APPROVED)})`
  const capped = sql`left join (
      select x.id, x.raw, least(x.raw, greatest(0, ${capRaw}::bigint - (sum(x.raw) over (order by x.submitted_at, x.id) - x.raw))) as cents
      from (${rawRows}) x
    ) cap on cap.id = s.id`
  const [rawTotal] = await db.execute<{ total: string }>(sql`select coalesce(sum(raw), 0) as total from (${rawRows}) x`)
  const budgetReached = Number(rawTotal?.total ?? 0) > capRaw
  const paidCols = sql`coalesce(cap.cents, 0)::bigint as earned_cents,
      least(${outsideRaw}, coalesce(cap.cents, 0))::bigint as outside_paid_cents,
      (coalesce(cap.raw, 0) > coalesce(cap.cents, 0)) as budget_reached`
  // Each post with its latest figures (the newest day row).
  const latest = sql`
    select s.id, s.platform, s.platform_post_id, s.post_url, s.published_at, s.submitted_at, s.state, ${paidCols}, s.creator_id,
      s.thumbnail_url, s.video_url, s.counted_views, s.verified_views, s.latest_views, a.handle, u.username,
      case when u.email like '%@clippers.invalid' and u.display_name <> 'Imported from a CSV' then u.display_name end as stand_in,
      coalesce(v.views, 0)::bigint as views, coalesce(v.likes, 0)::bigint as likes, v.insight_views,
      coalesce(v.comments, 0)::bigint as comments, coalesce(v.shares, 0)::bigint as shares
    from submissions s
    left join linked_accounts a on a.id = s.linked_account_id
    left join users u on u.id = s.creator_id
    ${snap}
    ${capped}`

  type ClipRow = {
    id: string
    platform: string
    platform_post_id: string
    post_url: string
    thumbnail_url: string | null
    video_url: string | null
    counted_views: string
    verified_views: string
    latest_views: string
    published_at: Date | null
    submitted_at: Date
    state: string
    earned_cents: string
    outside_paid_cents: string
    budget_reached: boolean
    handle: string | null
    username: string | null
    stand_in: string | null
    views: string
    likes: string
    comments: string
    shares: string
    insight_views: string | null
  }
  const toClip = (r: ClipRow): ReportClip => ({
    id: r.id,
    platform: r.platform,
    platformPostId: r.platform_post_id,
    thumbnail: r.thumbnail_url,
    video: r.video_url,
    countedViews: n(r.counted_views),
    handle: handleFor({ handle: r.handle, url: r.post_url, username: r.username, standIn: r.stand_in }),
    url: r.post_url,
    postedAt: r.published_at ? new Date(r.published_at).toISOString() : null,
    submittedAt: new Date(r.submitted_at).toISOString(),
    status: statusOf(r.state),
    views: n(r.views),
    likes: n(r.likes),
    comments: n(r.comments),
    shares: n(r.shares),
    payoutCents: n(r.earned_cents),
    budgetReached: !!r.budget_reached,
    payout:
      r.state === 'paid_out' || n(r.outside_paid_cents) > 0
        ? 'paid'
        : APPROVED.includes(r.state) && n(r.earned_cents) > 0
          ? 'pending'
          : 'none',
    // Verified by the creator's proof, or by the page owner's insights staff added.
    verified:
      (n(r.verified_views) > 0 && n(r.verified_views) >= n(r.latest_views)) ||
      (r.insight_views !== null && n(r.insight_views) >= n(r.latest_views)),
  })

  const order =
    q.sort === 'newest'
      ? sql`submitted_at desc`
      : q.sort === 'spend'
        ? sql`earned_cents desc, views desc, submitted_at desc`
        : sql`views desc, submitted_at desc`
  const [totals, byPlatform, top, series, spend, budget, pageRows, pageCount, counts, accounts, perPlatformDay] =
    await Promise.all([
      db.execute<{ views: string; likes: string; comments: string; shares: string; clips: string }>(sql`
      with l as (${latest} where ${inRange} and s.state in (${list(counted)}))
      select coalesce(sum(views), 0) as views, coalesce(sum(likes), 0) as likes, coalesce(sum(comments), 0) as comments,
        coalesce(sum(shares), 0) as shares, count(*) as clips from l`),
      db.execute<{ platform: string; views: string; clips: string; spent: string }>(sql`
      with l as (${latest} where ${inRange} and s.state in (${list(counted)}))
      select platform, coalesce(sum(views), 0) as views, count(*) as clips, coalesce(sum(earned_cents), 0) as spent
      from l group by platform order by views desc`),
      db.execute<ClipRow>(sql`
      with l as (${latest} where ${inRange} and s.state in (${list(counted)}))
      select * from l order by views desc, submitted_at desc limit 10`),
      // Cumulative views by day: each post's latest figure per day (view_snapshot_days), carried forward, summed.
      db.execute<{ day: string; views: string; clips: string }>(sql`
      with raw as (
        select v.submission_id, v.day, v.views, false as insight
        from view_snapshot_days v join submissions s on s.id = v.submission_id
        where ${inRange} and s.state in (${list(counted)}) and v.day <= ${toDay}::date
        union all
        -- A page owner's insights count on the day they were read, or the report's last day if later,
        -- so the chart ends on the same total as the figures (owner, 2026-11-19).
        select pi.submission_id, least(pi.read_on, ${toDay}::date), pi.views, true
        from post_insights pi join submissions s on s.id = pi.submission_id
        where ${inRange} and s.state in (${list(counted)})
      ), by_day as (
        select submission_id, day, max(views) as views, bool_or(insight) as insight from raw group by submission_id, day
      ), daily as (
        -- A post with insights never drops below them on a later day.
        select submission_id, day,
          case when bool_or(insight) over (partition by submission_id)
            then max(views) over (partition by submission_id order by day) else views end as views
        from by_day
      ), deltas as (
        select day, views - lag(views, 1, 0::bigint) over (partition by submission_id order by day) as delta from daily
      ), per_day as (
        select day, sum(delta) as delta from deltas group by day
      ), days as (
        select d::date as day from generate_series(${fromDay}::date, ${toDay}::date, interval '1 day') d
      ), submitted as (
        select (s.submitted_at at time zone 'UTC')::date as day, count(*) as clips from submissions s
        where ${inRange} group by 1
      )
      select to_char(days.day, 'YYYY-MM-DD') as day,
        coalesce(sum(coalesce(per_day.delta, 0)) over (order by days.day), 0) as views,
        coalesce(submitted.clips, 0) as clips
      from days left join per_day on per_day.day = days.day left join submitted on submitted.day = days.day
      order by days.day`),
      // Spend by day from the ledger: money reserved for posts counts when reserved; returns when returned.
      // A demo campaign's ledger rows were all written the day it was built, so its spend is spread over
      // the days each post gained its views instead (owner request, 2026-10-14).
      db.execute<{ day: string; spend: string; clips: string }>(sql`
      with moves as (${
        // Spend by day follows the posts when it is not the ledger's own: a per-post fee, or a budget cap.
        flatFee || budgetReached
          ? sql`
        select (l.submitted_at at time zone 'UTC')::date as day, sum(l.earned_cents)::bigint as spend
        from (${latest} where ${inRange} and s.state in (${list(APPROVED)})) l group by 1`
          : c.demo
            ? sql`
        select day, sum(spend)::bigint as spend from (
          select v.day, (v.views - lag(v.views, 1, 0::bigint) over (partition by v.submission_id order by v.day))
            * (s.earned_cents + ${outside}) / nullif(max(v.views) over (partition by v.submission_id), 0) as spend
          from view_snapshot_days v join submissions s on s.id = v.submission_id
          where s.campaign_id = ${campaignId} and s.state in (${list(APPROVED)})
            and v.day >= ${fromDay}::date and v.day <= ${toDay}::date
        ) x group by day`
            : sql`
        select day, sum(spend)::bigint as spend from (
          select (t.created_at at time zone 'UTC')::date as day, -sum(e.amount_cents) as spend
          from ledger_transactions t
          join ledger_entries e on e.transaction_id = t.id
          join ledger_accounts a on a.id = e.account_id and a.kind = 'campaign_budget'
          where t.campaign_id = ${campaignId} and t.kind in ('earning_accrued', 'earning_reversed')
            and t.created_at >= ${fromTs}::timestamptz and t.created_at <= ${toTs}::timestamptz
          group by 1
          union all
          -- Pay outside the platform (owner, 2026-11-02) counts on the day the post went up.
          select (s.submitted_at at time zone 'UTC')::date as day, sum(${outside}) as spend
          from submissions s
          where ${inRange} and s.state in (${list(APPROVED)}) and ${outside} > 0
          group by 1
        ) z group by day`
      }
      ), submitted as (
        select (s.submitted_at at time zone 'UTC')::date as day, count(*) as clips from submissions s
        where ${inRange} group by 1
      )
      select to_char(coalesce(m.day, su.day), 'YYYY-MM-DD') as day, coalesce(m.spend, 0) as spend, coalesce(su.clips, 0) as clips
      from moves m full outer join submitted su on su.day = m.day order by 1`),
      // The budget block is always the whole campaign.
      db.execute<{ spent: string; paid: string; hold: string; views: string }>(sql`
      with l as (${latest} where s.campaign_id = ${campaignId} and s.state in (${list(APPROVED)}))
      select coalesce(sum(earned_cents), 0) as spent,
        coalesce(sum(earned_cents - outside_paid_cents) filter (where state = 'paid_out'), 0)
          + coalesce(sum(outside_paid_cents), 0) as paid,
        coalesce(sum(earned_cents - outside_paid_cents) filter (where state <> 'paid_out'), 0) as hold,
        coalesce(sum(views), 0) as views from l`),
      db.execute<ClipRow>(sql`
      with l as (${latest} where ${inRange}
        ${q.platform ? sql`and s.platform = ${q.platform}` : sql``}
        ${q.status ? sql`and s.state in (${list(q.status === 'approved' ? APPROVED : q.status === 'pending' ? PENDING : REJECTED)})` : sql``})
      select * from l order by ${order} limit ${PAGE_SIZE} offset ${(Math.max(1, q.page) - 1) * PAGE_SIZE}`),
      db.execute<{ total: string }>(sql`
      select count(*) as total from submissions s where ${inRange}
        ${q.platform ? sql`and s.platform = ${q.platform}` : sql``}
        ${q.status ? sql`and s.state in (${list(q.status === 'approved' ? APPROVED : q.status === 'pending' ? PENDING : REJECTED)})` : sql``}`),
      db.execute<{ submitted: string; approved: string; pending: string; rejected: string }>(sql`
      select count(*) as submitted,
        count(*) filter (where s.state in (${list(APPROVED)})) as approved,
        count(*) filter (where s.state in (${list(PENDING)})) as pending,
        count(*) filter (where s.state in (${list(REJECTED)})) as rejected
      from submissions s where ${inRange}`),
      db.execute<{
        handle: string | null
        post_url: string
        username: string | null
        stand_in: string | null
        posts: string
        spent: string
      }>(sql`
      with l as (${latest} where ${inRange} and s.state in (${list(counted)}))
      select max(handle) as handle, max(post_url) as post_url, max(username) as username, max(stand_in) as stand_in,
        count(*) as posts, coalesce(sum(earned_cents), 0) as spent
      from l group by creator_id order by spent desc, posts desc limit 10`),
      db.execute<{ day: string; platform: string; clips: string }>(sql`
      select to_char((s.submitted_at at time zone 'UTC')::date, 'YYYY-MM-DD') as day, s.platform, count(*) as clips
      from submissions s where ${inRange} group by 1, 2 order by 1`),
    ])

  const t = totals[0]!
  const b = budget[0]!
  const spentCents = n(b.spent)
  const ecpm = (spent: number, views: number) => (views > 0 ? Math.round((spent * 1000) / views) : null)
  return {
    campaign: {
      title: c.title,
      startAt: c.startAt?.toISOString() ?? null,
      status: ['live', 'closing'].includes(c.status)
        ? 'Live'
        : ['closed', 'cancelled'].includes(c.status)
          ? 'Ended'
          : 'Not started',
      thumbnail: c.coverImageUrl,
      rateCentsPer1000: c.rateCentsPer1000,
      minViewsToEarn: c.minViewsToEarn,
    },
    range: { from: fromDay, to: toDay },
    totals: { views: n(t.views), likes: n(t.likes), comments: n(t.comments), shares: n(t.shares), clips: n(t.clips) },
    viewsByDay: series.map((r) => ({ day: r.day, views: n(r.views), clips: n(r.clips) })),
    budget: {
      budgetCents: c.budgetCents,
      spentCents,
      paidOutCents: n(b.paid),
      holdCents: n(b.hold),
      remainingCents: c.budgetCents - spentCents,
      ecpmCents: ecpm(spentCents, n(b.views)),
    },
    platforms: byPlatform.map((r) => ({
      platform: r.platform,
      views: n(r.views),
      clips: n(r.clips),
      spentCents: n(r.spent),
      ecpmCents: ecpm(n(r.spent), n(r.views)),
    })),
    spendByDay: spend.map((r) => ({ day: r.day, spendCents: n(r.spend), clips: n(r.clips) })),
    accounts: (() => {
      const total = accounts.reduce((sum, a) => sum + n(a.spent), 0)
      return accounts.map((a) => ({
        handle: handleFor({ handle: a.handle, url: a.post_url, username: a.username, standIn: a.stand_in }),
        posts: n(a.posts),
        spentCents: n(a.spent),
        share: total > 0 ? Math.round((n(a.spent) / total) * 1000) / 10 : 0,
      }))
    })(),
    clipsByPlatformDay: perPlatformDay.map((r) => ({ day: r.day, platform: r.platform, clips: n(r.clips) })),
    topClips: top.map(toClip),
    counts: {
      submitted: n(counts[0]?.submitted),
      approved: n(counts[0]?.approved),
      pending: n(counts[0]?.pending),
      rejected: n(counts[0]?.rejected),
    },
    submissions: {
      rows: pageRows.map(toClip),
      total: n(pageCount[0]?.total),
      page: Math.max(1, q.page),
      pageSize: PAGE_SIZE,
    },
    lastUpdated: first?.last_snapshot ? new Date(first.last_snapshot).toISOString() : null,
  }
}

/** Every submission in range, for the CSV download: the list's rows in the list's order, up to 5,000. */
export async function campaignReportRows(db: DbOrTx, campaignId: string, q: ReportQuery): Promise<ReportClip[]> {
  const all: ReportClip[] = []
  for (let page = 1; page <= 100; page++) {
    const r = await campaignReport(db, campaignId, { ...q, page })
    if (!r) break
    all.push(...r.submissions.rows)
    if (r.submissions.rows.length < PAGE_SIZE) break
  }
  return all
}

/**
 * The client report can count what was spent at a multiple of the clippers' earnings, per campaign
 * (`campaigns.client_spend_factor`, owner rule 2026-10-17: Marrz-Audio at 2, a $2 CPM on a $1 campaign,
 * every other campaign at 1). Staff screens and the ledger keep the clippers' figures.
 */
const clientClip = (c: ReportClip, f: number): ReportClip => ({ ...c, payoutCents: c.payoutCents * f })

/** The report as the client sees it: every amount spent at the client's rate. The budget, views and counts unchanged. */
export function forClient(r: CampaignReport, f: number, clientBudgetCents: number | null = null): CampaignReport {
  if (f === 1 && clientBudgetCents === null) return r
  const budgetCents = clientBudgetCents ?? r.budget.budgetCents
  const x = (v: number) => v * f
  const xn = (v: number | null) => (v === null ? null : v * f)
  return {
    ...r,
    campaign: { ...r.campaign, rateCentsPer1000: x(r.campaign.rateCentsPer1000) },
    // The budget is the campaign's, or the one set for the client's report; spend is at the client's rate.
    budget: {
      budgetCents,
      spentCents: x(r.budget.spentCents),
      paidOutCents: x(r.budget.paidOutCents),
      holdCents: x(r.budget.holdCents),
      remainingCents: Math.max(0, budgetCents - x(r.budget.spentCents)),
      ecpmCents: xn(r.budget.ecpmCents),
    },
    platforms: r.platforms.map((p) => ({ ...p, spentCents: x(p.spentCents), ecpmCents: xn(p.ecpmCents) })),
    spendByDay: r.spendByDay.map((d) => ({ ...d, spendCents: x(d.spendCents) })),
    accounts: r.accounts.map((a) => ({ ...a, spentCents: x(a.spentCents) })),
    topClips: r.topClips.map((c) => clientClip(c, f)),
    submissions: { ...r.submissions, rows: r.submissions.rows.map((c) => clientClip(c, f)) },
  }
}

/** One clip at the client's rate, for the CSV export. */
export const clipForClient = (c: ReportClip, f: number) => clientClip(c, f)
