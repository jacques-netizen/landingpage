// Database schema. Mirrors 02_DATA_AND_MONEY.md section 2, plus the columns Auth.js needs.
// Money is bigint whole cents (columns end in _cents). Rates are integer cents per 1,000 views.
// Percentages are integer basis points (_bps). No floats anywhere.
import { sql } from 'drizzle-orm'
import {
  bigint,
  bigserial,
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
  date,
} from 'drizzle-orm/pg-core'

const citext = customType<{ data: string }>({ dataType: () => 'citext' })
const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' })

const tz = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' })
const cents = (name: string) => bigint(name, { mode: 'number' })
const id = () => uuid('id').primaryKey().defaultRandom()
const timestamps = {
  createdAt: tz('created_at').notNull().defaultNow(),
  updatedAt: tz('updated_at')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}

const inList = (column: string, values: readonly string[]) =>
  sql.raw(`${column} in (${values.map((v) => `'${v}'`).join(',')})`)

// ---------- Identity ----------

export const USER_STATUSES = ['active', 'suspended', 'closed'] as const

export const users = pgTable(
  'users',
  {
    id: id(),
    email: citext('email').notNull().unique(),
    // Auth.js reads these by property name: name, emailVerified, image.
    name: text('display_name'),
    image: text('avatar_url'),
    emailVerified: tz('email_verified_at'),
    // Chosen at sign up (owner request, 2026-10-07): shown instead of the email, and used to sign in
    // with a password. Older accounts have none until they set one on their profile.
    username: citext('username').unique(),
    passwordHash: text('password_hash'),
    discordUsername: text('discord_username'),
    isPrivateProfile: boolean('is_private_profile').notNull().default(false),
    isAdultConfirmed: boolean('is_adult_confirmed').notNull().default(false),
    adultConfirmedAt: tz('adult_confirmed_at'),
    termsAcceptedAt: tz('terms_accepted_at'),
    status: text('status').notNull().default('active'),
    // Notification preferences (03_SYSTEMS.md section 9): email is on by default; new campaign alerts can be switched off.
    notifyEmail: boolean('notify_email').notNull().default(true),
    notifyNewCampaigns: boolean('notify_new_campaigns').notNull().default(true),
    // Staff only (owner, 2026-11-10): finance and admins hear when a clipper adds or changes a payout method.
    notifyPayoutChanges: boolean('notify_payout_changes').notNull().default(true),
    // Referrals (owner, 2026-12-09): the creator's own invite code, and who invited them and when.
    referralCode: citext('referral_code').unique(),
    referredBy: uuid('referred_by'),
    referredAt: tz('referred_at'),
    // Partner links (owner, 2026-12-21): the partner link this account signed up through, if any.
    partnerLinkId: uuid('partner_link_id'),
    ...timestamps,
  },
  () => [check('users_status_check', inList('status', USER_STATUSES))],
)

// Files staff upload (campaign covers and assets). Small files live in the database; with a storage
// bucket configured, the bytes live there and this row keeps the key.
export const files = pgTable('files', {
  id: id(),
  name: text('name').notNull(),
  contentType: text('content_type').notNull(),
  sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
  storage: text('storage').notNull(),
  storageKey: text('storage_key'),
  data: bytea('data'),
  uploadedBy: uuid('uploaded_by').references(() => users.id),
  ...timestamps,
})

// A 6-digit code emailed when someone signs in with their password on a device we do not know yet.
// Only a keyed hash of the code is kept; the row is deleted once used or replaced.
export const signInCodes = pgTable(
  'sign_in_codes',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: tz('expires_at').notNull(),
    ...timestamps,
  },
  (t) => [index('sign_in_codes_user').on(t.userId)],
)

// Devices that passed an email code (or created the account). A password sign-in from one of them
// needs no code. The browser keeps the token; only its hash is stored.
export const trustedDevices = pgTable(
  'trusted_devices',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: tz('expires_at').notNull(),
    ...timestamps,
  },
  (t) => [index('trusted_devices_user').on(t.userId)],
)

export const STAFF_ROLE_VALUES = ['reviewer', 'finance', 'admin'] as const

export const staffRoles = pgTable(
  'staff_roles',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.role] }),
    check('staff_roles_role_check', inList('role', STAFF_ROLE_VALUES)),
  ],
)

// One row per way of signing in. Doubles as the Auth.js accounts table.
export const AUTH_PROVIDERS = ['email', 'google', 'discord'] as const

export const authIdentities = pgTable(
  'auth_identities',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    provider: text('provider').notNull(),
    providerAccountId: text('provider_user_id').notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: text('token_type'),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
    ...timestamps,
  },
  (t) => [
    unique('auth_identities_provider_user').on(t.provider, t.providerAccountId),
    check('auth_identities_provider_check', inList('provider', AUTH_PROVIDERS)),
  ],
)

// Auth.js database sessions. Expire after 30 days idle (03_SYSTEMS.md section 1).
export const sessions = pgTable('sessions', {
  sessionToken: text('session_token').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: tz('expires').notNull(),
  ...timestamps,
})

// Auth.js magic link tokens.
export const verificationTokens = pgTable(
  'verification_tokens',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: tz('expires').notNull(),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
)

export const PAYOUT_STATUSES = ['none', 'pending', 'verified', 'restricted'] as const

export const creatorProfiles = pgTable(
  'creator_profiles',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    payoutStatus: text('payout_status').notNull().default('none'),
    payoutProvider: text('payout_provider'),
    payoutProviderRef: text('payout_provider_ref'),
    taxStatus: text('tax_status').notNull().default('not_collected'),
    strikesActive: integer('strikes_active').notNull().default(0),
    staffNotes: text('staff_notes'),
    ...timestamps,
  },
  () => [check('creator_profiles_payout_status_check', inList('payout_status', PAYOUT_STATUSES))],
)

// ---------- Accounts and clients ----------

export const PLATFORMS = ['tiktok', 'instagram', 'youtube', 'x'] as const
export const LINK_METHODS = ['oauth', 'bio_code'] as const
export const LINKED_ACCOUNT_STATUSES = ['pending', 'verified', 'failed', 'removed'] as const

export const linkedAccounts = pgTable(
  'linked_accounts',
  {
    id: id(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => users.id),
    platform: text('platform').notNull(),
    platformUserId: text('platform_user_id'),
    handle: text('handle').notNull(),
    linkMethod: text('link_method').notNull(),
    verifiedAt: tz('verified_at'),
    verificationCode: text('verification_code'),
    verificationExpiresAt: tz('verification_expires_at'),
    followers: integer('followers'),
    accountCreatedAt: tz('account_created_at'),
    tokenCiphertext: bytea('token_ciphertext'),
    status: text('status').notNull().default('pending'),
    lastCheckedAt: tz('last_checked_at'),
    ...timestamps,
  },
  (t) => [
    // A platform account belongs to one creator at a time. A removed link frees it.
    uniqueIndex('linked_accounts_platform_user')
      .on(t.platform, t.platformUserId)
      .where(sql`${t.status} <> 'removed'`),
    check('linked_accounts_platform_check', inList('platform', PLATFORMS)),
    check('linked_accounts_link_method_check', inList('link_method', LINK_METHODS)),
    check('linked_accounts_status_check', inList('status', LINKED_ACCOUNT_STATUSES)),
  ],
)

export const clients = pgTable('clients', {
  id: id(),
  name: text('name').notNull(),
  contactName: text('contact_name'),
  contactEmail: text('contact_email'),
  serviceFeeBps: integer('service_fee_bps').notNull().default(0),
  notes: text('notes'),
  ...timestamps,
})

// ---------- Campaigns ----------

export const CAMPAIGN_TYPES = ['clipping', 'logo', 'music', 'ugc'] as const
export const CAMPAIGN_VISIBILITIES = ['public', 'private'] as const
export const CAMPAIGN_STATUSES = ['draft', 'awaiting_funding', 'live', 'closing', 'closed', 'cancelled'] as const

export const termsVersions = pgTable('terms_versions', {
  id: id(),
  campaignId: uuid('campaign_id').references((): AnyPgColumn => campaigns.id),
  bodyMarkdown: text('body_markdown').notNull(),
  effectiveAt: tz('effective_at').notNull(),
  ...timestamps,
})

export const campaigns = pgTable(
  'campaigns',
  {
    id: id(),
    clientId: uuid('client_id').references(() => clients.id),
    seriesId: uuid('series_id'),
    type: text('type').notNull(),
    title: text('title').notNull(),
    coverImageUrl: text('cover_image_url'),
    // A demo campaign made from public clips for a showcase (owner request, 2026-10-14): never listed to
    // creators, never checked by the worker, never counted on the leaderboard. Its money is play money.
    demo: boolean('demo').notNull().default(false),
    // The client report counts what was spent at this many times the clippers' earnings (owner rule,
    // 2026-10-17: Marrz-Audio only, clippers $1 and the agency $1 per 1,000 views). 1 everywhere else.
    clientSpendFactor: integer('client_spend_factor').notNull().default(1),
    // Staff keep it open (owner, 2026-12-01): never closed automatically, by end date or budget; staff close it.
    keepOpen: boolean('keep_open').notNull().default(false),
    // The budget the client report shows, in cents, when it differs from the clippers' budget (owner
    // request, 2026-10-17: Davido X Winnerman-Audio shows $2,000). Null shows the campaign's budget.
    clientBudgetCents: cents('client_budget_cents'),
    // Max spend (owner, 2026-12-09): the most clippers can earn on the campaign in total, in cents, when
    // staff want a stop below the budget. Null: the budget is the only limit.
    maxSpendCents: cents('max_spend_cents'),
    // A flat amount paid per approved post outside the platform (owner, 2026-11-02: the Billboard campaign
    // paid $10 a post on top of the per-view rate). Never in the ledger; the client report adds it to spend.
    postFeeCents: cents('post_fee_cents').notNull().default(0),
    // Set when staff delete a campaign that has money or posts: hidden everywhere, kept for the books.
    deletedAt: tz('deleted_at'),
    briefMarkdown: text('brief_markdown'),
    assets: jsonb('assets').$type<{ label: string; url: string }[]>().notNull().default([]),
    examplePosts: jsonb('example_posts').$type<string[]>().notNull().default([]),
    platforms: text('platforms').array().notNull(),
    budgetCents: cents('budget_cents').notNull(),
    rateCentsPer1000: integer('rate_cents_per_1000').notNull(),
    capPerPostCents: cents('cap_per_post_cents'),
    capPerCreatorCents: cents('cap_per_creator_cents'),
    minViewsToEarn: integer('min_views_to_earn').notNull().default(0),
    minEngagementBps: integer('min_engagement_bps'),
    maxPostsPerAccount: integer('max_posts_per_account'),
    minFollowers: integer('min_followers'),
    minAccountAgeDays: integer('min_account_age_days'),
    languages: text('languages').array(),
    allowedRegions: text('allowed_regions').array(),
    blockedRegions: text('blocked_regions').array(),
    requiredHashtags: text('required_hashtags').array(),
    requireAdDisclosure: boolean('require_ad_disclosure').notNull().default(false),
    minDurationSeconds: integer('min_duration_seconds'),
    keepLiveDays: integer('keep_live_days').notNull().default(30),
    visibility: text('visibility').notNull().default('public'),
    accessCode: text('access_code'),
    startAt: tz('start_at'),
    endAt: tz('end_at'),
    status: text('status').notNull().default('draft'),
    closedAt: tz('closed_at'),
    releaseAt: tz('release_at'),
    currentTermsVersionId: uuid('current_terms_version_id').references((): AnyPgColumn => termsVersions.id),
    // Template-specific rules (01_PRODUCT.md section 6.2), e.g. logo file, safe zone, audio link.
    templateFields: jsonb('template_fields').$type<Record<string, string | number | boolean>>().notNull().default({}),
    // Rules text being edited before it is saved as a terms version.
    termsDraftMarkdown: text('terms_draft_markdown'),
    // Signs the client's report links (client report brief, 2026-10-12). Rotating it revokes every link.
    reportSecret: text('report_secret'),
    ...timestamps,
  },
  () => [
    check('campaigns_type_check', inList('type', CAMPAIGN_TYPES)),
    check('campaigns_visibility_check', inList('visibility', CAMPAIGN_VISIBILITIES)),
    check('campaigns_status_check', inList('status', CAMPAIGN_STATUSES)),
    check('campaigns_budget_positive', sql`budget_cents > 0`),
    check('campaigns_rate_positive', sql`rate_cents_per_1000 > 0`),
  ],
)

export const clientReportLinks = pgTable('client_report_links', {
  id: id(),
  clientId: uuid('client_id')
    .notNull()
    .references(() => clients.id),
  campaignId: uuid('campaign_id').references(() => campaigns.id),
  tokenHash: text('token_hash').notNull().unique(),
  revokedAt: tz('revoked_at'),
  ...timestamps,
})

export const campaignMembers = pgTable(
  'campaign_members',
  {
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaigns.id),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => users.id),
    joinedAt: tz('joined_at').notNull().defaultNow(),
    // The campaign rules version the creator accepted when joining through the creator integration.
    termsVersionId: uuid('terms_version_id').references(() => termsVersions.id),
    // The partner link the creator joined this campaign through, if any (owner, 2026-12-21).
    partnerLinkId: uuid('partner_link_id'),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.campaignId, t.creatorId] })],
)

// ---------- Submissions and views ----------

export const SUBMISSION_STATES = [
  'checking',
  'rejected_auto',
  'needs_review',
  'needs_info',
  'approved',
  'earning',
  'flagged',
  'final',
  'paid_out',
  'rejected',
  'removed',
  'appealed',
] as const

export const submissions = pgTable(
  'submissions',
  {
    id: id(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaigns.id),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => users.id),
    linkedAccountId: uuid('linked_account_id').references(() => linkedAccounts.id),
    platform: text('platform').notNull(),
    postUrl: text('post_url').notNull(),
    platformPostId: text('platform_post_id').notNull(),
    state: text('state').notNull().default('checking'),
    reasonCode: text('reason_code'),
    reasonNote: text('reason_note'),
    termsVersionId: uuid('terms_version_id')
      .notNull()
      .references(() => termsVersions.id),
    rateCentsPer1000Locked: integer('rate_cents_per_1000_locked').notNull(),
    publishedAt: tz('published_at'),
    submittedAt: tz('submitted_at').notNull(),
    baselineViews: bigint('baseline_views', { mode: 'number' }).notNull().default(0),
    latestViews: bigint('latest_views', { mode: 'number' }).notNull().default(0),
    countedViews: bigint('counted_views', { mode: 'number' }).notNull().default(0),
    earnedCents: cents('earned_cents').notNull().default(0),
    mediaHash: text('media_hash'),
    // The automatic check results the creator saw, in order (03_SYSTEMS.md section 4).
    checkResults: jsonb('check_results'),
    creatorNote: text('creator_note'),
    // When the next view check is due (03_SYSTEMS.md 3.2). Null once tracking has ended.
    nextCheckAt: tz('next_check_at'),
    // First check that could not see the post, for the grace period in 03_SYSTEMS.md 3.4.
    missingSince: tz('missing_since'),
    // The post's picture and video file as the platform last gave them (client report, 2026-10-12).
    // Platform file links expire, so each check refreshes them.
    thumbnailUrl: text('thumbnail_url'),
    videoUrl: text('video_url'),
    mediaUpdatedAt: tz('media_updated_at'),
    // 'video' or 'image' as the platform describes the post; null until a check could tell. Only picture
    // posts may update their views with a proof (owner rule, 2026-10-14).
    mediaKind: text('media_kind'),
    // The views the newest approved verification showed (owner brief, 2026-10-15). The post's views are
    // the higher of the scraped count and this, so a verified count stands until the scraper passes it.
    verifiedViews: bigint('verified_views', { mode: 'number' }).notNull().default(0),
    // A clip staff added from its video file after the post went offline (owner decision, 2026-11-02).
    // It shows on the campaign and the client report with the figures staff typed; it is never checked
    // and never earns.
    archived: boolean('archived').notNull().default(false),
    // What the clipper was paid for this post outside the platform (owner, 2026-11-02: the Billboard posts
    // were $10 each). Never in the ledger; the client report counts it as spent and paid out.
    outsidePaidCents: cents('outside_paid_cents').notNull().default(0),
    // Music tracking (owner, 2026-11-12): whether the post uses the campaign's official sound, from the
    // sound the platform reports on each check. Null on posts of campaigns with no tracked song.
    // matched, original_sound, different_sound or not_checked (the platform gave no sound).
    soundCheckStatus: text('sound_check_status'),
    detectedSoundId: text('detected_sound_id'),
    detectedSoundTitle: text('detected_sound_title'),
    soundCheckedAt: tz('sound_checked_at'),
    ...timestamps,
  },
  (t) => [
    unique('submissions_campaign_post').on(t.campaignId, t.platform, t.platformPostId),
    index('submissions_next_check').on(t.nextCheckAt),
    check('submissions_state_check', inList('state', SUBMISSION_STATES)),
    check(
      'submissions_sound_check_status_check',
      sql`sound_check_status is null or sound_check_status in ('matched','original_sound','different_sound','not_checked')`,
    ),
  ],
)

export const viewSnapshots = pgTable(
  'view_snapshots',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    submissionId: uuid('submission_id')
      .notNull()
      .references(() => submissions.id),
    takenAt: tz('taken_at').notNull(),
    views: bigint('views', { mode: 'number' }),
    likes: bigint('likes', { mode: 'number' }),
    comments: bigint('comments', { mode: 'number' }),
    shares: bigint('shares', { mode: 'number' }),
    saves: bigint('saves', { mode: 'number' }),
    isPublic: boolean('is_public'),
    source: text('source'),
    raw: jsonb('raw'),
    ...timestamps,
  },
  (t) => [index('view_snapshots_submission_taken').on(t.submissionId, t.takenAt.desc())],
)

// The latest snapshot per post per UTC day (client report brief, 2026-10-12): the report's day-by-day
// series and per-post latest figures read this instead of every snapshot. Written with each snapshot.
export const viewSnapshotDays = pgTable(
  'view_snapshot_days',
  {
    submissionId: uuid('submission_id')
      .notNull()
      .references(() => submissions.id),
    day: date('day').notNull(),
    takenAt: tz('taken_at').notNull(),
    views: bigint('views', { mode: 'number' }).notNull(),
    likes: bigint('likes', { mode: 'number' }),
    comments: bigint('comments', { mode: 'number' }),
    shares: bigint('shares', { mode: 'number' }),
  },
  (t) => [primaryKey({ columns: [t.submissionId, t.day] })],
)

// A post's figures from its page owner's own insights screen, for reporting only (owner, 2026-11-19:
// the @londonbaithead posts on the Davido campaign, whose insights count Facebook cross-post views too).
// The staff pages and the client report show the higher of the scraped views and these. Nothing that
// pays reads this table: earnings, payouts and spend still come from counted views and the ledger, and
// the view checks never write it.
export const postInsights = pgTable('post_insights', {
  submissionId: uuid('submission_id')
    .primaryKey()
    .references(() => submissions.id),
  views: bigint('views', { mode: 'number' }).notNull(),
  // Views per app when the insights split them, like { instagram: 234228, facebook: 1154987 }.
  viewsByApp: jsonb('views_by_app'),
  likes: bigint('likes', { mode: 'number' }),
  comments: bigint('comments', { mode: 'number' }),
  reposts: bigint('reposts', { mode: 'number' }),
  saves: bigint('saves', { mode: 'number' }),
  // Everything else the screen showed (profile activity, follows, audience by country), as read.
  extra: jsonb('extra'),
  source: text('source').notNull(),
  readOn: date('read_on').notNull(),
  setBy: uuid('set_by').references(() => users.id),
  ...timestamps,
})

export const REVIEW_OUTCOMES = ['approve', 'reject', 'request_info', 'reverse', 'remove', 'set_pending'] as const

export const reviewDecisions = pgTable(
  'review_decisions',
  {
    id: id(),
    submissionId: uuid('submission_id')
      .notNull()
      .references(() => submissions.id),
    reviewerId: uuid('reviewer_id').references(() => users.id),
    outcome: text('outcome').notNull(),
    reasonCode: text('reason_code'),
    note: text('note'),
    ...timestamps,
  },
  () => [check('review_decisions_outcome_check', inList('outcome', REVIEW_OUTCOMES))],
)

export const FLAG_STATUSES = ['open', 'cleared', 'confirmed'] as const

export const fraudFlags = pgTable(
  'fraud_flags',
  {
    id: id(),
    submissionId: uuid('submission_id')
      .notNull()
      .references(() => submissions.id),
    kind: text('kind').notNull(),
    detail: jsonb('detail'),
    status: text('status').notNull().default('open'),
    resolvedAt: tz('resolved_at'),
    resolvedBy: uuid('resolved_by').references(() => users.id),
    ...timestamps,
  },
  () => [check('fraud_flags_status_check', inList('status', FLAG_STATUSES))],
)

export const APPEAL_STATUSES = ['open', 'upheld', 'overturned'] as const

export const appeals = pgTable(
  'appeals',
  {
    id: id(),
    submissionId: uuid('submission_id')
      .notNull()
      .unique()
      .references(() => submissions.id),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => users.id),
    message: text('message').notNull(),
    status: text('status').notNull().default('open'),
    // The submission's state when the appeal opened, restored if the decision is upheld.
    previousState: text('previous_state'),
    links: text('links').array(),
    reply: text('reply'),
    reviewerId: uuid('reviewer_id').references(() => users.id),
    dueAt: tz('due_at').notNull(),
    resolvedAt: tz('resolved_at'),
    ...timestamps,
  },
  () => [check('appeals_status_check', inList('status', APPEAL_STATUSES))],
)

export const VIEW_PROOF_STATUSES = ['requested', 'submitted', 'approved', 'rejected'] as const

// A creator's own proof of a post's views (owner request, 2026-10-14): for posts whose views the platform
// does not give (picture posts) or when the automatic check has stopped. The creator asks for a code,
// records their analytics screen with the code in the recording, uploads the recording and a screenshot,
// and staff set the views from it. Only staff can change the views.
export const viewProofs = pgTable(
  'view_proofs',
  {
    id: id(),
    submissionId: uuid('submission_id')
      .notNull()
      .references(() => submissions.id),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => users.id),
    // The one-time code the recording must show, like MDE-7K4Q. Expires 24 hours after it was issued.
    code: text('code').notNull(),
    status: text('status').notNull().default('requested'),
    claimedViews: bigint('claimed_views', { mode: 'number' }),
    screenshotFileId: uuid('screenshot_file_id').references(() => files.id),
    recordingFileId: uuid('recording_file_id').references(() => files.id),
    note: text('note'),
    submittedAt: tz('submitted_at'),
    // Staff's decision: the views they set (approved) or why not (rejected).
    reviewerId: uuid('reviewer_id').references(() => users.id),
    reviewedAt: tz('reviewed_at'),
    setViews: bigint('set_views', { mode: 'number' }),
    decisionNote: text('decision_note'),
    // Raised when the claim looks too big (over 10 times the scraped count, or over 50,000 on an
    // Instagram post): 'claim_over_10x' or 'claim_over_50k'. Staff see it beside the verification.
    flag: text('flag'),
    ...timestamps,
  },
  (t) => [
    index('view_proofs_submission').on(t.submissionId),
    index('view_proofs_status').on(t.status),
    check('view_proofs_status_check', inList('status', VIEW_PROOF_STATUSES)),
  ],
)

export const warnings = pgTable('warnings', {
  id: id(),
  creatorId: uuid('creator_id')
    .notNull()
    .references(() => users.id),
  reasonCode: text('reason_code'),
  note: text('note'),
  // The post the warning came from, so an overturned appeal can clear it.
  submissionId: uuid('submission_id').references(() => submissions.id),
  expiresAt: tz('expires_at'),
  createdBy: uuid('created_by').references(() => users.id),
  ...timestamps,
})

// ---------- Money ----------

export const LEDGER_ACCOUNT_KINDS = [
  'client_funds_holding',
  'campaign_budget',
  'creator_pending',
  'creator_available',
  'payout_in_transit',
  'platform_revenue',
  'external',
] as const

export const ledgerAccounts = pgTable(
  'ledger_accounts',
  {
    id: id(),
    kind: text('kind').notNull(),
    ownerType: text('owner_type'),
    ownerId: uuid('owner_id'),
    ...timestamps,
  },
  (t) => [
    unique('ledger_accounts_owner').on(t.kind, t.ownerType, t.ownerId).nullsNotDistinct(),
    check('ledger_accounts_kind_check', inList('kind', LEDGER_ACCOUNT_KINDS)),
  ],
)

export const ledgerTransactions = pgTable('ledger_transactions', {
  id: id(),
  kind: text('kind').notNull(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  campaignId: uuid('campaign_id'),
  submissionId: uuid('submission_id'),
  creatorId: uuid('creator_id'),
  payoutId: uuid('payout_id'),
  memo: text('memo'),
  createdBy: uuid('created_by'),
  ...timestamps,
})

// Positive amount adds to the account, negative takes from it. Each transaction's entries sum to zero
// (enforced by a deferred trigger in Phase 1).
export const ledgerEntries = pgTable(
  'ledger_entries',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    transactionId: uuid('transaction_id')
      .notNull()
      .references(() => ledgerTransactions.id),
    accountId: uuid('account_id')
      .notNull()
      .references(() => ledgerAccounts.id),
    amountCents: cents('amount_cents').notNull(),
    ...timestamps,
  },
  (t) => [index('ledger_entries_account').on(t.accountId), index('ledger_entries_transaction').on(t.transactionId)],
)

// whop: paid as a Whop transfer to the clipper's Whop payout account (owner, 2026-11-24).
export const WITHDRAWAL_METHODS = ['stripe_connect', 'paypal', 'crypto', 'bank_transfer', 'whop'] as const
export const WITHDRAWAL_STATUSES = ['requested', 'approved', 'in_batch', 'sent', 'paid', 'failed', 'cancelled'] as const

export const payoutBatches = pgTable('payout_batches', {
  id: id(),
  createdBy: uuid('created_by').references(() => users.id),
  status: text('status'),
  sentAt: tz('sent_at'),
  ...timestamps,
})

export const withdrawals = pgTable(
  'withdrawals',
  {
    id: id(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => users.id),
    method: text('method').notNull(),
    amountCents: cents('amount_cents').notNull(),
    feeCents: cents('fee_cents').notNull(),
    netCents: cents('net_cents').notNull(),
    // Where the money goes, as it was when requested: "COIN|network|address" or "BANK|country|bank|account|name".
    destination: text('destination'),
    status: text('status').notNull().default('requested'),
    batchId: uuid('batch_id').references(() => payoutBatches.id),
    partnerReference: text('partner_reference'),
    failureReason: text('failure_reason'),
    ...timestamps,
  },
  () => [
    check('withdrawals_method_check', inList('method', WITHDRAWAL_METHODS)),
    check('withdrawals_status_check', inList('status', WITHDRAWAL_STATUSES)),
    check('withdrawals_net_check', sql`net_cents = amount_cents - fee_cents`),
  ],
)

// ---------- Support tables ----------

export const NOTIFICATION_EMAIL_STATUSES = ['pending', 'sending', 'sent', 'skipped', 'failed'] as const

export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    body: text('body'),
    link: text('link'),
    readAt: tz('read_at'),
    // The email for this notification, sent by the worker from this row.
    emailStatus: text('email_status').notNull().default('pending'),
    emailAttempts: integer('email_attempts').notNull().default(0),
    emailClaimedAt: tz('email_claimed_at'),
    emailedAt: tz('emailed_at'),
    ...timestamps,
  },
  (t) => [
    check('notifications_email_status_check', inList('email_status', NOTIFICATION_EMAIL_STATUSES)),
    index('notifications_email_pending')
      .on(t.createdAt)
      .where(sql`${t.emailStatus} in ('pending', 'sending')`),
    index('notifications_user_created').on(t.userId, t.createdAt),
  ],
)

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedBy: uuid('updated_by').references(() => users.id),
  ...timestamps,
})

export const reasonCodes = pgTable('reason_codes', {
  code: text('code').primaryKey(),
  label: text('label').notNull(),
  appliesTo: text('applies_to').array(),
  creatorMessage: text('creator_message').notNull(),
  ...timestamps,
})

// Append only. A trigger in the migrations blocks UPDATE and DELETE.
// Every deploy that reached the live site (owner, 2026-11-09: "track what changes are being made to the
// platform and where they came from"), written by the migrate step before each deploy from what Railway
// says it is deploying. Code changes themselves are listed in CHANGELOG.md.
export const deploys = pgTable('deploys', {
  id: id(),
  commitSha: text('commit_sha').notNull().unique(),
  branch: text('branch'),
  message: text('message'),
  author: text('author'),
  railwayDeploymentId: text('railway_deployment_id'),
  ...timestamps,
})

export const auditLog = pgTable(
  'audit_log',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    actorId: uuid('actor_id'),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id'),
    before: jsonb('before'),
    after: jsonb('after'),
    ...timestamps,
  },
  (t) => [index('audit_log_entity').on(t.entity, t.entityId), index('audit_log_created').on(t.createdAt)],
)

export const apiKeys = pgTable('api_keys', {
  id: id(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id),
  keyHash: text('key_hash').notNull().unique(),
  label: text('label'),
  lastUsedAt: tz('last_used_at'),
  revokedAt: tz('revoked_at'),
  ...timestamps,
})

// Legal pages (terms, privacy, campaign rules, cookies). Every change is a new version; the newest
// version whose effective date has passed is the one in force (01_PRODUCT.md section 8.1).
export const LEGAL_SLUGS = ['terms', 'privacy', 'campaign-rules', 'cookies', 'brand-terms'] as const

export const legalDocuments = pgTable(
  'legal_documents',
  {
    id: id(),
    slug: text('slug').notNull(),
    version: integer('version').notNull(),
    title: text('title').notNull(),
    bodyMarkdown: text('body_markdown').notNull(),
    effectiveAt: tz('effective_at').notNull(),
    createdBy: uuid('created_by').references(() => users.id),
    ...timestamps,
  },
  (t) => [
    unique('legal_documents_slug_version').on(t.slug, t.version),
    check('legal_documents_slug_check', inList('slug', LEGAL_SLUGS)),
  ],
)

// Campaign reports written for a client (owner brief, 2026-10-26): a weekly report frozen when it is
// published, or a final report whose numbers are read again on every open. Every edit is a new version;
// the report points at the version being edited and the version that is public.
export const REPORT_KINDS = ['week', 'final'] as const
export const REPORT_STATUSES = ['draft', 'published'] as const

export const campaignReports = pgTable(
  'campaign_reports',
  {
    id: id(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaigns.id),
    kind: text('kind').notNull(),
    weekNumber: integer('week_number'),
    slug: text('slug').notNull().unique(),
    status: text('status').notNull().default('draft'),
    currentVersionId: uuid('current_version_id'),
    publishedVersionId: uuid('published_version_id'),
    publishedAt: tz('published_at'),
    // A weekly report's figures as they were when it was published. Null for final reports.
    publishedData: jsonb('published_data'),
    // Clip pictures copied to our storage, by submission id: platform picture links expire.
    covers: jsonb('covers').$type<Record<string, string>>().notNull().default({}),
    createdBy: uuid('created_by').references(() => users.id),
    ...timestamps,
  },
  (t) => [
    index('campaign_reports_campaign').on(t.campaignId),
    check('campaign_reports_kind_check', inList('kind', REPORT_KINDS)),
    check('campaign_reports_status_check', inList('status', REPORT_STATUSES)),
  ],
)

export const campaignReportVersions = pgTable(
  'campaign_report_versions',
  {
    id: id(),
    reportId: uuid('report_id')
      .notNull()
      .references(() => campaignReports.id),
    number: integer('number').notNull(),
    parentId: uuid('parent_id'),
    spec: jsonb('spec').notNull(),
    // The figures the text was written against, to tell when a refreshed number makes a sentence wrong.
    data: jsonb('data').notNull(),
    // What changed: the instruction typed, or a short note for toggles, reorders and restores.
    note: text('note').notNull(),
    createdBy: uuid('created_by').references(() => users.id),
    ...timestamps,
  },
  (t) => [unique('campaign_report_versions_number').on(t.reportId, t.number)],
)

// ---------- Partner API (owner decision, 2026-10-28) ----------
// Read-only API for partners staff approve by hand. A key sees live campaigns (or, in sandbox mode, demo
// campaigns only), all of them or those of chosen clients. Only the key's hash is stored.
export const PARTNER_KEY_MODES = ['live', 'sandbox'] as const
export const WEBHOOK_EVENTS = ['campaign.started', 'campaign.ended', 'clip.approved', 'clip.views_updated'] as const
// Creator integration (owner, 2026-12-10): a partner app (EAT) runs the creator screens and MDE runs
// tracking, review, earnings and payouts. Its key acts for the creators it signed up, and these events
// tell it what changed for them.
export const PARTNER_KEY_KINDS = ['reporting', 'integration'] as const
export const INTEGRATION_EVENTS = [
  'campaign.updated',
  'creator.updated',
  'account.updated',
  'submission.status_changed',
  'submission.views_updated',
  'earnings.updated',
  'withdrawal.updated',
] as const

// Partner links (owner, 2026-12-21: "set up a referral link system" for communities like ClipLaunch that
// push campaigns to their clippers). Tracking only: no money moves (owner's choice). A link is for a
// partner in general, or for one campaign. Sign-ups and campaign joins through it are counted.
export const partnerLinks = pgTable('partner_links', {
  id: uuid('id').primaryKey().defaultRandom(),
  partner: text('partner').notNull(),
  code: citext('code').notNull().unique(),
  campaignId: uuid('campaign_id').references(() => campaigns.id),
  createdBy: uuid('created_by').references(() => users.id),
  archivedAt: tz('archived_at'),
  ...timestamps,
})

export const partnerKeys = pgTable(
  'partner_keys',
  {
    id: id(),
    partner: text('partner').notNull(),
    mode: text('mode').notNull(),
    /** The first characters of the key, shown so staff and the partner can tell keys apart. */
    prefix: text('prefix').notNull(),
    keyHash: text('key_hash').notNull().unique(),
    /** Clients whose campaigns the key sees; null sees every campaign. */
    clientIds: uuid('client_ids').array(),
    /** "reporting": the read-only partner API. "integration": acts for the creators it signs up. */
    kind: text('kind').notNull().default('reporting'),
    createdBy: uuid('created_by').references(() => users.id),
    lastUsedAt: tz('last_used_at'),
    revokedAt: tz('revoked_at'),
    ...timestamps,
  },
  () => [
    check('partner_keys_mode_check', inList('mode', PARTNER_KEY_MODES)),
    check('partner_keys_kind_check', inList('kind', PARTNER_KEY_KINDS)),
  ],
)

/** A creator signed up through an integration key, by the partner's own id for them. */
export const integrationCreators = pgTable(
  'integration_creators',
  {
    keyId: uuid('key_id')
      .notNull()
      .references(() => partnerKeys.id),
    externalId: text('external_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.keyId, t.externalId] })],
)

/** The answer to a write sent with an Idempotency-Key, so a retry gets the same answer back. */
export const apiIdempotency = pgTable(
  'api_idempotency',
  {
    keyId: uuid('key_id')
      .notNull()
      .references(() => partnerKeys.id),
    idempotencyKey: text('idempotency_key').notNull(),
    request: text('request').notNull(),
    status: integer('status').notNull(),
    body: jsonb('body').notNull(),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.keyId, t.idempotencyKey] })],
)

/** What an integration key was last told about each object, to send an event only when it changes. */
export const integrationSnapshots = pgTable(
  'integration_snapshots',
  {
    keyId: uuid('key_id')
      .notNull()
      .references(() => partnerKeys.id),
    object: text('object').notNull(),
    objectId: text('object_id').notNull(),
    hash: text('hash').notNull(),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.keyId, t.object, t.objectId] })],
)

export const partnerWebhooks = pgTable(
  'partner_webhooks',
  {
    id: id(),
    keyId: uuid('key_id')
      .notNull()
      .references(() => partnerKeys.id),
    url: text('url').notNull(),
    /** Signs every delivery (HMAC-SHA256); shown to the partner once. */
    secret: text('secret').notNull(),
    events: text('events').array().notNull(),
    disabledAt: tz('disabled_at'),
    ...timestamps,
  },
  (t) => [index('partner_webhooks_key').on(t.keyId)],
)

export const webhookDeliveries = pgTable(
  'webhook_deliveries',
  {
    id: id(),
    webhookId: uuid('webhook_id')
      .notNull()
      .references(() => partnerWebhooks.id),
    /** The event's id, the same for every webhook it goes to; a retry never makes a second one. */
    eventId: text('event_id').notNull(),
    event: text('event').notNull(),
    payload: jsonb('payload').notNull(),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: tz('next_attempt_at'),
    lastStatus: integer('last_status'),
    lastError: text('last_error'),
    deliveredAt: tz('delivered_at'),
    failedAt: tz('failed_at'),
    ...timestamps,
  },
  (t) => [
    unique('webhook_deliveries_event').on(t.webhookId, t.eventId),
    index('webhook_deliveries_due').on(t.nextAttemptAt),
  ],
)

/** How far the webhook job has looked for new events, per event kind. */
export const webhookCursors = pgTable('webhook_cursors', {
  name: text('name').primaryKey(),
  at: tz('at').notNull(),
})

// ---------- Music tracking (owner, 2026-11-12) ----------
// For campaigns run for a song: what happened to the song (streams, Shazams, uses of the sound,
// charts), next to the clips. A campaign is tracked when it has at least one row in music_tracks.

export const MUSIC_ACCESS_STATUSES = ['not_requested', 'requested', 'granted', 'declined'] as const
export const SOUND_RULES = ['warn', 'reject'] as const
export const BASELINE_STATUSES = ['pending', 'ready', 'short', 'unavailable'] as const
export const SOUND_CHECK_STATUSES = ['matched', 'original_sound', 'different_sound', 'not_checked'] as const

/** The artist behind a campaign's songs. One per campaign. */
export const musicArtists = pgTable(
  'music_artists',
  {
    id: id(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaigns.id),
    name: text('name').notNull(),
    spotifyArtistId: text('spotify_artist_id'),
    /** The music data provider's own id for the artist, once a song lookup gave it. */
    provider: text('provider'),
    providerArtistId: text('provider_artist_id'),
    tiktokHandle: text('tiktok_handle'),
    instagramHandle: text('instagram_handle'),
    youtubeChannelId: text('youtube_channel_id'),
    /** Whether the client gave MDE access to Spotify for Artists and Apple Music for Artists. */
    s4aAccessStatus: text('s4a_access_status').notNull().default('not_requested'),
    amfaAccessStatus: text('amfa_access_status').notNull().default('not_requested'),
    ...timestamps,
  },
  (t) => [
    unique('music_artists_campaign').on(t.campaignId),
    check('music_artists_s4a_check', inList('s4a_access_status', MUSIC_ACCESS_STATUSES)),
    check('music_artists_amfa_check', inList('amfa_access_status', MUSIC_ACCESS_STATUSES)),
  ],
)

export const musicTracks = pgTable(
  'music_tracks',
  {
    id: id(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaigns.id),
    musicArtistId: uuid('music_artist_id').references(() => musicArtists.id),
    title: text('title').notNull(),
    isrc: text('isrc'),
    spotifyTrackId: text('spotify_track_id'),
    /** The provider's match: its id, and the title and artist it found, for staff to confirm. */
    provider: text('provider'),
    providerTrackId: text('provider_track_id'),
    providerTitle: text('provider_title'),
    providerArtistName: text('provider_artist_name'),
    matchConfirmedAt: tz('match_confirmed_at'),
    matchConfirmedBy: uuid('match_confirmed_by').references(() => users.id),
    /** The sound clippers are given: the link, the clip id at its end, and the id the platform reports. */
    tiktokSoundUrl: text('tiktok_sound_url'),
    tiktokClipId: text('tiktok_clip_id'),
    tiktokMusicId: text('tiktok_music_id'),
    instagramAudioUrl: text('instagram_audio_url'),
    instagramAudioId: text('instagram_audio_id'),
    youtubeVideoId: text('youtube_video_id'),
    releaseDate: date('release_date', { mode: 'string' }),
    /** The day clips started going out. The "before" period ends the day before. */
    launchDate: date('launch_date', { mode: 'string' }).notNull(),
    targetCountries: text('target_countries').array(),
    baselineDays: integer('baseline_days').notNull().default(28),
    baselineStatus: text('baseline_status').notNull().default('pending'),
    /** After this day nothing new is pulled. Null: still open. */
    trackingEndDate: date('tracking_end_date', { mode: 'string' }),
    /** warn: a post without the official sound is labelled for the reviewer; reject: it is also flagged. */
    soundRule: text('sound_rule').notNull().default('warn'),
    ...timestamps,
  },
  (t) => [
    index('music_tracks_campaign').on(t.campaignId),
    check('music_tracks_baseline_status_check', inList('baseline_status', BASELINE_STATUSES)),
    check('music_tracks_sound_rule_check', inList('sound_rule', SOUND_RULES)),
    check('music_tracks_baseline_days_check', sql`baseline_days between 1 and 365`),
  ],
)

/**
 * One number for a song or an artist on one day (or one week, for weekly exports), from one source.
 * Running totals are stored as they come (is_cumulative) and daily changes are worked out when read.
 */
export const musicMetricSnapshots = pgTable(
  'music_metric_snapshots',
  {
    id: id(),
    musicTrackId: uuid('music_track_id').references(() => musicTracks.id),
    musicArtistId: uuid('music_artist_id').references(() => musicArtists.id),
    date: date('date', { mode: 'string' }).notNull(),
    periodStart: date('period_start', { mode: 'string' }),
    periodEnd: date('period_end', { mode: 'string' }),
    source: text('source').notNull(),
    metric: text('metric').notNull(),
    value: bigint('value', { mode: 'number' }).notNull(),
    isCumulative: boolean('is_cumulative').notNull().default(false),
    /** ISO country code; null is worldwide. */
    country: text('country'),
    city: text('city'),
    /** Who typed it, for manual rows. */
    enteredBy: uuid('entered_by').references(() => users.id),
    note: text('note'),
    ...timestamps,
  },
  (t) => [
    unique('music_metric_snapshots_point')
      .on(t.musicTrackId, t.musicArtistId, t.date, t.source, t.metric, t.country, t.city)
      .nullsNotDistinct(),
    index('music_metric_snapshots_track').on(t.musicTrackId, t.metric, t.date),
    check('music_metric_snapshots_one_owner', sql`(music_track_id is null) <> (music_artist_id is null)`),
    check('music_metric_snapshots_value_check', sql`value >= 0`),
  ],
)

export const chartEntries = pgTable(
  'chart_entries',
  {
    id: id(),
    musicTrackId: uuid('music_track_id')
      .notNull()
      .references(() => musicTracks.id),
    date: date('date', { mode: 'string' }).notNull(),
    chartPlatform: text('chart_platform').notNull(),
    chartName: text('chart_name').notNull(),
    country: text('country'),
    city: text('city'),
    position: integer('position').notNull(),
    previousPosition: integer('previous_position'),
    /** The first day on the chart, when the provider gives it (soundcharts-more, 18 Nov). */
    entryDate: date('entry_date', { mode: 'string' }),
    source: text('source').notNull(),
    enteredBy: uuid('entered_by').references(() => users.id),
    ...timestamps,
  },
  (t) => [
    unique('chart_entries_point')
      .on(t.musicTrackId, t.date, t.chartPlatform, t.chartName, t.country, t.city)
      .nullsNotDistinct(),
    check('chart_entries_position_check', sql`position > 0`),
  ],
)

/**
 * A song's place on one playlist, as the music data provider reports it (soundcharts-more, 18 Nov). One row
 * per playlist and entry day, so a song that left and came back has two rows. Updated on every pull.
 */
export const musicPlaylistEntries = pgTable(
  'music_playlist_entries',
  {
    id: id(),
    musicTrackId: uuid('music_track_id')
      .notNull()
      .references(() => musicTracks.id),
    source: text('source').notNull(),
    platform: text('platform').notNull(),
    /** The provider's id for the playlist, and the platform's own. */
    playlistId: text('playlist_id').notNull(),
    playlistIdentifier: text('playlist_identifier'),
    name: text('name').notNull(),
    /** editorial, algorithmic, user and so on, as the provider names it. */
    type: text('type'),
    country: text('country'),
    followers: bigint('followers', { mode: 'number' }),
    entryDate: date('entry_date', { mode: 'string' }).notNull(),
    exitDate: date('exit_date', { mode: 'string' }),
    position: integer('position'),
    peakPosition: integer('peak_position'),
    positionDate: date('position_date', { mode: 'string' }),
    ...timestamps,
  },
  (t) => [
    unique('music_playlist_entries_point').on(t.musicTrackId, t.source, t.platform, t.playlistId, t.entryDate),
    index('music_playlist_entries_track').on(t.musicTrackId, t.entryDate),
  ],
)

/** Each music pull, for the data health list and the provider's monthly request count. */
export const musicJobRuns = pgTable(
  'music_job_runs',
  {
    id: id(),
    jobName: text('job_name').notNull(),
    musicTrackId: uuid('music_track_id').references(() => musicTracks.id),
    /** The UTC day the run was for: a second run on the same day for the same track does nothing. */
    runDate: date('run_date', { mode: 'string' }).notNull(),
    startedAt: tz('started_at').notNull().defaultNow(),
    finishedAt: tz('finished_at'),
    status: text('status').notNull().default('running'),
    error: text('error'),
    /** Calls made to each source, e.g. { soundcharts: 3, scrapecreators: 1 }. */
    requestsUsed: jsonb('requests_used').$type<Record<string, number>>().notNull().default({}),
    /**
     * What the provider answered on this run: status, number of dates, field names, ids, errors
     * (soundcharts-fix, 15 Nov). Shape: PullDiagnostic in @mde/music. Null on runs from before.
     */
    diagnostic: jsonb('diagnostic').$type<Record<string, unknown>>(),
  },
  (t) => [
    index('music_job_runs_track').on(t.musicTrackId, t.runDate),
    check('music_job_runs_status_check', sql`status in ('running','ok','failed')`),
  ],
)

// ---------- Members (owner, 2026-12-06: the $50 a month membership) ----------
// A member is a normal user with an active membership row. Membership comes from Whop (a paid
// subscription) or from staff (granted by hand in the admin). Members read the modules, set up their
// own campaigns and see the coaching page under /member.

export const MEMBERSHIP_STATUSES = ['active', 'past_due', 'cancelled'] as const
export const MEMBERSHIP_SOURCES = ['staff', 'whop'] as const

export const memberships = pgTable(
  'memberships',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('active'),
    source: text('source').notNull(),
    // Whop's id for the subscription (mem_...), when it came from Whop.
    whopMembershipId: text('whop_membership_id').unique(),
    // End of the paid period Whop last reported. Null for staff grants (no end).
    currentPeriodEnd: tz('current_period_end'),
    grantedBy: uuid('granted_by').references(() => users.id),
    note: text('note'),
    ...timestamps,
  },
  () => [
    check('memberships_status_check', inList('status', MEMBERSHIP_STATUSES)),
    check('memberships_source_check', inList('source', MEMBERSHIP_SOURCES)),
  ],
)

// One row per lesson a member marked done. lesson_key is "<module slug>/<lesson slug>".
export const lessonProgress = pgTable(
  'lesson_progress',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lessonKey: text('lesson_key').notNull(),
    completedAt: tz('completed_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonKey] })],
)

// What a member wrote or ticked in a lesson (owner, 2026-12-07): worksheet answers, template blanks and
// checklist ticks. block_key is "module/lesson/block-slug" from the built content; field is the question,
// blank or item number ("0", "1", ...). A tick is value '1'; clearing an answer deletes its row.
export const memberAnswers = pgTable(
  'member_answers',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    blockKey: text('block_key').notNull(),
    field: text('field').notNull(),
    value: text('value').notNull(),
    updatedAt: tz('updated_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.blockKey, t.field] }),
    check('member_answers_value_length', sql`char_length(value) <= 4000`),
  ],
)

// Group calls for members (owner, 2026-12-07: "a calendar in the platform" instead of emailed invites).
// Staff add a call; members see it on /member/calls and say whether they are joining. Cancelling is soft
// (cancelled_at), so members see it was cancelled. The time is stored in UTC; staff enter it in a zone.
export const MEMBER_CALL_RSVP_STATUSES = ['going', 'not_going'] as const

export const memberCalls = pgTable(
  'member_calls',
  {
    id: id(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    startsAt: tz('starts_at').notNull(),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    joinUrl: text('join_url'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    cancelledAt: tz('cancelled_at'),
    ...timestamps,
  },
  (t) => [
    index('member_calls_starts').on(t.startsAt),
    check('member_calls_duration_check', sql`duration_minutes between 5 and 600`),
  ],
)

// One row per member who answered: going or not going. Changed until the call starts.
export const memberCallRsvps = pgTable(
  'member_call_rsvps',
  {
    callId: uuid('call_id')
      .notNull()
      .references(() => memberCalls.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: text('status').notNull(),
    updatedAt: tz('updated_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.callId, t.userId] }),
    check('member_call_rsvps_status_check', inList('status', MEMBER_CALL_RSVP_STATUSES)),
  ],
)

// A campaign a member asked for. self_serve: the member pays the budget and staff approve it before it
// goes live. large: an application for the done-for-you team, no payment here.
export const MEMBER_CAMPAIGN_KINDS = ['self_serve', 'large'] as const
export const MEMBER_CAMPAIGN_STATUSES = [
  'draft',
  'awaiting_payment',
  'paid',
  'approved',
  'rejected',
  'live',
  'refunded',
  'submitted',
  'contacted',
] as const

export const memberCampaignRequests = pgTable(
  'member_campaign_requests',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    kind: text('kind').notNull(),
    status: text('status').notNull().default('draft'),
    title: text('title').notNull(),
    brief: text('brief').notNull().default(''),
    contentUrl: text('content_url'),
    platforms: text('platforms')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    // What the member pays. The fee comes off it; the rest is the budget clippers are paid from.
    budgetCents: cents('budget_cents').notNull().default(0),
    feeBps: integer('fee_bps').notNull().default(0),
    feeCents: cents('fee_cents').notNull().default(0),
    creatorBudgetCents: cents('creator_budget_cents').notNull().default(0),
    rateCentsPer1000: integer('rate_cents_per_1000'),
    // Large campaign applications only.
    company: text('company'),
    phone: text('phone'),
    goal: text('goal'),
    whopPaymentId: text('whop_payment_id').unique(),
    paidAt: tz('paid_at'),
    reviewedBy: uuid('reviewed_by').references(() => users.id),
    reviewedAt: tz('reviewed_at'),
    staffNote: text('staff_note'),
    campaignId: uuid('campaign_id').references(() => campaigns.id),
    ...timestamps,
  },
  (t) => [
    index('member_campaign_requests_user').on(t.userId, t.createdAt),
    index('member_campaign_requests_status').on(t.status, t.createdAt),
    check('member_campaign_requests_kind_check', inList('kind', MEMBER_CAMPAIGN_KINDS)),
    check('member_campaign_requests_status_check', inList('status', MEMBER_CAMPAIGN_STATUSES)),
    check(
      'member_campaign_requests_money_check',
      sql`budget_cents >= 0 and fee_cents >= 0 and creator_budget_cents >= 0 and fee_cents + creator_budget_cents = budget_cents`,
    ),
  ],
)
