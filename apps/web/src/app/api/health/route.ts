import { db } from '@mde/db'
import { sql } from 'drizzle-orm'
import { NextResponse, type NextRequest } from 'next/server'
import { googleCheck } from '@/server/google-check'
import { providerStatus } from '@/server/providers'
import { workerStatus } from '@/server/worker-status'
import { whopWebhookStatus } from '@/server/whop-webhook'

export const dynamic = 'force-dynamic'

// For the host's health check: the app is up and can reach its database. With ?hosts=1 it also shows
// which address headers reached the app, to check the domain setup (nothing secret).
export async function GET(req: NextRequest) {
  const hosts = req.nextUrl.searchParams.get('hosts')
    ? {
        host: req.headers.get('host'),
        xForwardedHost: req.headers.get('x-forwarded-host'),
        forwarded: req.headers.get('forwarded'),
        viaCloudflare: !!req.headers.get('cf-ray'),
        appUrl: process.env.APP_URL ?? null,
        brandHost: process.env.BRAND_HOST ?? null,
      }
    : undefined
  try {
    await db().execute(sql`select 1`)
    // Which providers answer for each platform. Empty means posts there go to review without their
    // stats and no views are counted: set DATA_PROVIDER_API_KEY (or YOUTUBE_API_KEY).
    // The worker's heartbeat and any live campaign without a snapshot for over 3 hours.
    // ?storage=1: how full the database is and what takes the space (2026-12-07: the database disk filled
    // up and took the site down). Sizes and table names only, never data.
    const storage = req.nextUrl.searchParams.get('storage') ? await storageReport() : undefined
    return NextResponse.json({
      ok: true,
      ...(storage ? { storage } : {}),
      providers: providerStatus(),
      worker: await workerStatus(),
      // Whether Google accepts the app's sign-in and YouTube addresses; rejected lists any it refuses.
      google: await googleCheck(),
      // The Whop webhook: the last hourly check (ok, reenabled, created, failed...) and the last delivery
      // accepted or refused. Times, event types and reasons only.
      whopWebhook: await whopWebhookStatus().catch(() => null),
      ...(hosts ? { hosts } : {}),
    })
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 })
  }
}

async function storageReport() {
  const mb = (b: unknown) => Math.round(Number(b) / 1048576)
  const out: Record<string, unknown> = {}
  try {
    const [d] = await db().execute<{ b: string }>(sql`select pg_database_size(current_database()) as b`)
    out.databaseMb = mb(d?.b)
    const t = await db().execute<{ name: string; b: string }>(sql`
      select c.relname as name, pg_total_relation_size(c.oid) as b from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where c.relkind = 'r' and n.nspname = 'public' order by 2 desc limit 8`)
    out.tablesMb = Object.fromEntries(t.map((r) => [r.name, mb(r.b)]))
  } catch (err) {
    out.sizeError = String(err).slice(0, 200)
  }
  try {
    // Replication slots hold on to old write-ahead log until read; an unused one fills the disk.
    const s = await db().execute<{ name: string; active: boolean; b: string | null }>(sql`
      select slot_name as name, active, pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn) as b
      from pg_replication_slots`)
    out.replicationSlots = s.map((r) => ({ name: r.name, active: r.active, retainedWalMb: mb(r.b ?? 0) }))
    const [w] = await db().execute<{ b: string }>(sql`select coalesce(sum(size), 0) as b from pg_ls_waldir()`)
    out.walMb = mb(w?.b)
  } catch (err) {
    out.walError = String(err).slice(0, 200)
  }
  return out
}
