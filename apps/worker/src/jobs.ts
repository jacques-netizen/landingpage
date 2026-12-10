// Scheduled jobs (03_SYSTEMS.md section 11). Every job must be safe to run twice: a retry or two
// workers picking up the same tick must not change the result.
import { runCampaignLifecycle } from '@mde/campaigns'
import { env } from '@mde/config'
import { writeAudit, type Db } from '@mde/db'
import { ledgerCheck } from '@mde/money'
import { buildMusicProvider, runMusicPulls } from '@mde/music'
import { deliverPendingEmails, notifyAppealDeadlines } from '@mde/notifications'
import type { LinkedAccount, ProviderRouter } from '@mde/platforms'
import { deliverWebhooks, queueIntegrationEvents, queueWebhookEvents } from '@mde/partners'
import { expireStrikes } from '@mde/review'
import { runAccountRechecks, runDueViewChecks, runReleases, staleCampaigns } from '@mde/tracking'

export type JobContext = {
  db: Db
  now: Date
  router: ProviderRouter
  tokenFor?: (account: LinkedAccount) => Promise<string | null>
}

export type ScheduledJob = {
  /** How often the job runs, in milliseconds. */
  every: number
  run: (ctx: JobContext) => Promise<Record<string, unknown>>
}

const MINUTE = 60_000

export const SCHEDULED_JOBS: Record<string, ScheduledJob> = {
  // Closes campaigns whose end date has passed or whose budget is used up.
  'campaign-lifecycle': { every: 5 * MINUTE, run: ({ db, now }) => runCampaignLifecycle(db, now) },
  // Each post carries its own next check time (the interval table); this picks up whatever is due.
  'view-checks': {
    every: MINUTE,
    run: ({ db, now, router, tokenFor }) => runDueViewChecks(db, { router, tokenFor, now }),
  },
  // A live campaign with tracked posts and no snapshot for over 3 hours means the checks have stopped:
  // an error in the logs, so it is seen in Railway (owner request, 2026-10-12).
  'snapshot-watch': {
    every: 15 * MINUTE,
    run: async ({ db, now }) => {
      const stale = await staleCampaigns(db, now)
      if (stale.length)
        console.error(JSON.stringify({ level: 'error', msg: 'no view snapshots for over 3 hours', campaigns: stale }))
      return { stale: stale.length, campaigns: stale.map((c) => c.title) }
    },
  },
  // Each verified account once a day; running hourly spreads the work and catches up after downtime.
  'account-recheck': {
    every: 60 * MINUTE,
    run: ({ db, now, router, tokenFor }) => runAccountRechecks(db, { router, tokenFor, now }),
  },
  // Releases earnings once a closed campaign's review window has passed, then returns unused budget.
  'release-earnings': { every: 60 * MINUTE, run: ({ db, now }) => runReleases(db, now) },
  // The money property checks on live data. Any failure is logged as an error and kept in the audit
  // log for staff (03_SYSTEMS.md section 11 and the alert in section 13).
  'ledger-check': {
    every: 24 * 60 * MINUTE,
    run: async ({ db }) => {
      const problems = await ledgerCheck(db)
      if (problems.length) {
        console.error(JSON.stringify({ level: 'error', msg: 'ledger check failed', problems }))
        await writeAudit(db, { actorId: null, action: 'ledger_check.failed', entity: 'ledger', after: problems })
      }
      return { errors: problems.length }
    },
  },
  // Partner webhooks (owner decision, 2026-10-28): new events since the last run, then due deliveries.
  'partner-webhooks': {
    every: MINUTE,
    run: async ({ db, now }) => ({
      ...(await queueWebhookEvents(db, now)),
      // Creator integration (owner, 2026-12-10): what changed for each partner app's creators.
      ...(await queueIntegrationEvents(db, process.env.APP_URL ?? '', now)),
      ...(await deliverWebhooks(db, { now })),
    }),
  },
  // Notification emails go out from the notification rows, with retries (03_SYSTEMS.md section 9).
  'email-send': { every: MINUTE, run: ({ db, now }) => deliverPendingEmails(db, { now }) },
  // Reviewers and admins hear once when an open appeal is within 24 hours of its reply date.
  'appeal-deadlines': { every: 60 * MINUTE, run: ({ db, now }) => notifyAppealDeadlines(db, now) },
  // Warnings stop counting as strikes after strike_days (03_SYSTEMS.md section 8).
  'strike-expiry': { every: 24 * 60 * MINUTE, run: ({ db, now }) => expireStrikes(db, now) },
  // Music tracking (owner, 2026-11-12): each open song once a day (streams from the music data provider,
  // the TikTok sound count from Scrape Creators). Hourly, so a song confirmed today gets its history soon
  // and a failed pull is tried again; a song already pulled today is skipped.
  'music-pull': {
    every: 60 * MINUTE,
    run: ({ db, now }) => {
      const e = env()
      return runMusicPulls(db, { provider: buildMusicProvider(e), scrapeCreatorsKey: e.DATA_PROVIDER_API_KEY, now })
    },
  },
}
