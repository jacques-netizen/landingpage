import { CampaignError, joinCampaign } from '@mde/campaigns'
import { db, tables } from '@mde/db'
import {
  createCreator,
  creatorIdFor,
  earningsFor,
  getCreator,
  getCreatorCampaign,
  getSubmission,
  idempotentAnswer,
  IntegrationError,
  isUuid,
  listAccounts,
  listCreatorCampaigns,
  listCreators,
  listSubmissions,
  listWithdrawals,
  recordJoinTerms,
  saveIdempotentAnswer,
  submissionOwner,
  toAccount,
  updateCreator,
  type PartnerKey,
} from '@mde/partners'
import { AccountError, addBioCodeAccount, removeAccount, renewBioCode, verifyBioCode, type Platform } from '@mde/platforms'
import { openAppeal, ReviewError } from '@mde/review'
import { submitPost } from '@mde/submissions'
import { and, eq } from 'drizzle-orm'
import { ACCOUNT_LINKING } from '@/lib/features'
import { withdrawFor, whopEnabled, WhopError, whopSetupLink } from '@/server/creator-ops'
import { apiBase, apiError, json, withKey } from '@/server/partner-api'
import { providers } from '@/server/providers'
import { rateLimit } from '@/server/rate-limit'
import { reasonMessages, tokenFor } from '@/server/submissions'

// The creator integration API (owner, 2026-12-10): the partner app (EAT) runs the creator screens and
// calls these endpoints for its creators; MDE runs the checks, tracking, review, earnings and payouts with
// the same code as its own site. Changes reach the partner as webhooks (packages/partners/src/integration.ts).
// Every write may carry an Idempotency-Key header, so a retried request never acts twice.

export const dynamic = 'force-dynamic'

const PLATFORMS: Platform[] = ['tiktok', 'instagram', 'youtube', 'x']

type Ctx = { key: PartnerKey; req: Request; parts: string[]; body: Record<string, unknown>; url: URL }

class Fail extends Error {
  constructor(
    public type: Parameters<typeof apiError>[0],
    message: string,
    public code?: string,
  ) {
    super(message)
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')

async function creatorParam(ctx: Ctx, id: string | undefined) {
  return creatorIdFor(db(), ctx.key, id)
}

/** A linked account that belongs to one of the key's creators. */
async function ownedAccount(ctx: Ctx, id: string | undefined) {
  if (!isUuid(id)) throw new Fail('not_found', 'No such account for this key.')
  const [a] = await db()
    .select({ creatorId: tables.linkedAccounts.creatorId })
    .from(tables.linkedAccounts)
    .innerJoin(tables.integrationCreators, eq(tables.integrationCreators.userId, tables.linkedAccounts.creatorId))
    .where(and(eq(tables.linkedAccounts.id, id), eq(tables.integrationCreators.keyId, ctx.key.id)))
  if (!a) throw new Fail('not_found', 'No such account for this key.')
  return { id, creatorId: a.creatorId }
}

async function accountJson(id: string) {
  const [a] = await db().select().from(tables.linkedAccounts).where(eq(tables.linkedAccounts.id, id))
  return toAccount(a!)
}

async function limited(name: string, max: number, seconds: number) {
  if (!(await rateLimit(`integration:${name}`, max, seconds)))
    throw new Fail('rate_limited', 'Too many requests for this creator. Wait a little and try again.')
}

function checksOut(
  checks: { check: number; label: string; status: string; reason?: string | null; detail?: string | null }[],
  messages: Record<string, string>,
) {
  return checks.map((c) => ({
    check: c.check,
    label: c.label,
    status: c.status,
    reason_code: c.status === 'fail' ? (c.reason ?? null) : null,
    message:
      c.status === 'fail'
        ? [c.reason && c.reason !== 'other' ? messages[c.reason] : null, c.detail].filter(Boolean).join(' ') || null
        : (c.detail ?? null),
  }))
}

// ---------- Handlers ----------

async function route(ctx: Ctx): Promise<Response> {
  const { key, req, parts, body, url } = ctx
  const m = req.method
  const [a, b, c] = parts
  const d = db()
  const base = apiBase()

  // Creators
  if (a === 'creators' && !b) {
    if (m === 'GET') {
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') ?? 100) || 100))
      return json(await listCreators(d, key, limit, url.searchParams.get('cursor')))
    }
    if (m === 'POST') {
      const { creator, created } = await createCreator(d, key, body)
      return json(creator, created ? 201 : 200)
    }
  }
  if (a === 'creators' && b && !c) {
    const id = await creatorParam(ctx, b)
    if (m === 'GET') return json(await getCreator(d, key, id))
    if (m === 'PATCH') return json(await updateCreator(d, key, id, body))
  }
  if (a === 'creators' && b && c === 'accounts') {
    const id = await creatorParam(ctx, b)
    if (m === 'GET') return json({ object: 'list', data: await listAccounts(d, [id]) })
    if (m === 'POST') {
      const platform = str(body.platform) as Platform
      if (!PLATFORMS.includes(platform))
        throw new Fail('invalid_request', 'platform must be tiktok, instagram, youtube or x.')
      await limited(`accounts:add:${id}`, 20, 3600)
      const row = await addBioCodeAccount(d, id, { platform, handle: str(body.handle) })
      return json(toAccount(row), 201)
    }
  }
  if (a === 'creators' && b && c === 'submissions' && m === 'GET') {
    const id = await creatorParam(ctx, b)
    return json({ object: 'list', data: await listSubmissions(d, [id], url.searchParams.get('campaign_id')) })
  }
  if (a === 'creators' && b && c === 'earnings' && m === 'GET') {
    const id = await creatorParam(ctx, b)
    return json((await earningsFor(d, [id]))[0])
  }
  if (a === 'creators' && b && c === 'withdrawals') {
    const id = await creatorParam(ctx, b)
    if (m === 'GET') return json({ object: 'list', data: await listWithdrawals(d, [id]) })
    if (m === 'POST') {
      if (key.mode !== 'live') throw new Fail('forbidden', 'Withdrawals need a live key.')
      const amount = body.amount_cents
      if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0)
        throw new Fail('invalid_request', 'amount_cents must be a positive whole number of US cents.')
      await limited(`withdraw:${id}`, 10, 3600)
      const r = await withdrawFor(id, amount)
      if (!r.ok) throw new Fail(r.code === 'not_found' ? 'not_found' : 'conflict', r.error, r.code)
      const [w] = (await listWithdrawals(d, [id])).filter((x) => x.id === r.id)
      return json(w, 201)
    }
  }
  if (a === 'creators' && b && c === 'payout-setup' && m === 'POST') {
    const id = await creatorParam(ctx, b)
    if (key.mode !== 'live') throw new Fail('forbidden', 'Payout setup needs a live key.')
    if (!whopEnabled()) throw new Fail('conflict', 'Payouts are not available yet.', 'payouts_unavailable')
    await limited(`whop-setup:${id}`, 10, 3600)
    const creator = await getCreator(d, key, id)
    return json({ object: 'payout_setup', creator_id: id, url: await whopSetupLink(id, creator!.username ?? creator!.email) })
  }

  // Accounts
  if (a === 'accounts' && b) {
    const acc = await ownedAccount(ctx, b)
    if (!c && m === 'GET') return json(await accountJson(acc.id))
    if (!c && m === 'DELETE') {
      await removeAccount(d, acc.creatorId, acc.id)
      return json({ id: acc.id, object: 'account', deleted: true })
    }
    if (c === 'verify' && m === 'POST') {
      await limited(`accounts:verify:${acc.id}`, 10, 3600)
      try {
        await verifyBioCode(d, providers(), acc.creatorId, acc.id)
      } catch (e) {
        // The account comes back with the reason, so the app can show it and let the creator try again.
        if (e instanceof AccountError)
          return json({ ...(await accountJson(acc.id)), verification_error: { code: e.code, message: e.message } })
        throw e
      }
      return json({ ...(await accountJson(acc.id)), verification_error: null })
    }
    if (c === 'renew-code' && m === 'POST') {
      await renewBioCode(d, acc.creatorId, acc.id)
      return json(await accountJson(acc.id))
    }
  }

  // Campaigns
  if (a === 'campaigns' && !b && m === 'GET')
    return json({ object: 'list', data: await listCreatorCampaigns(d, key, base, url.searchParams.get('status')) })
  if (a === 'campaigns' && b) {
    const campaign = await getCreatorCampaign(d, key, base, b)
    if (!campaign) throw new Fail('not_found', 'No such campaign.')
    if (!c && m === 'GET') return json(campaign)
    if (c === 'join' && m === 'POST') {
      const id = await creatorParam(ctx, str(body.creator_id))
      const version = campaign.rules?.version ?? null
      if (version && str(body.rules_version) !== version)
        throw new Fail(
          'conflict',
          'Send the rules_version the creator accepted. The campaign rules may have changed: show them again.',
          'rules_changed',
        )
      const [u] = await d.select({ status: tables.users.status }).from(tables.users).where(eq(tables.users.id, id))
      if (u?.status !== 'active') throw new Fail('conflict', 'This creator cannot join campaigns right now.', 'creator_suspended')
      try {
        await joinCampaign(d, id, campaign.id)
      } catch (e) {
        if (e instanceof CampaignError) throw new Fail('conflict', e.message, e.code)
        throw e
      }
      await recordJoinTerms(d, campaign.id, id, version)
      return json({ object: 'membership', campaign_id: campaign.id, creator_id: id, rules_version: version, joined: true })
    }
  }

  // Submissions
  if (a === 'submissions' && !b) {
    if (m === 'GET') {
      const only = url.searchParams.get('creator_id')
      const ids = only
        ? [await creatorParam(ctx, only)]
        : (
            await d
              .select({ id: tables.integrationCreators.userId })
              .from(tables.integrationCreators)
              .where(eq(tables.integrationCreators.keyId, key.id))
          ).map((r) => r.id)
      return json({ object: 'list', data: await listSubmissions(d, ids, url.searchParams.get('campaign_id')) })
    }
    if (m === 'POST') {
      const id = await creatorParam(ctx, str(body.creator_id))
      const campaignId = str(body.campaign_id)
      if (!(await getCreatorCampaign(d, key, base, campaignId))) throw new Fail('not_found', 'No such campaign.')
      const postUrl = str(body.url).trim().slice(0, 2000)
      if (!postUrl) throw new Fail('invalid_request', 'Send url: the link to the post.')
      const accountId = str(body.account_id)
      if (accountId) await ownedAccount(ctx, accountId)
      await limited(`submit:${id}`, 30, 3600)
      const result = await submitPost(
        d,
        {
          creatorId: id,
          campaignId,
          postUrl,
          linkedAccountId: accountId || null,
          note: str(body.note).slice(0, 1000) || null,
          requireLinkedAccount: ACCOUNT_LINKING,
        },
        { router: providers(), tokenFor },
      )
      const messages = await reasonMessages()
      const checks = checksOut(result.checks, messages)
      const submission = result.submissionId ? await getSubmission(d, [id], result.submissionId) : null
      return json(
        {
          object: 'submission_result',
          outcome: result.outcome,
          message: result.message ?? null,
          checks,
          submission,
        },
        submission ? 201 : 200,
      )
    }
  }
  if (a === 'submissions' && b) {
    const owner = await submissionOwner(d, key, b)
    if (!owner) throw new Fail('not_found', 'No such submission for this key.')
    if (!c && m === 'GET') return json(await getSubmission(d, [owner], b))
    if (c === 'appeal' && m === 'POST') {
      const links = Array.isArray(body.links) ? body.links.filter((l): l is string => typeof l === 'string') : []
      try {
        await openAppeal(d, owner, b, { message: str(body.message), links })
      } catch (e) {
        if (e instanceof ReviewError)
          throw new Fail(e.code === 'not_found' ? 'not_found' : e.code === 'note_required' ? 'invalid_request' : 'conflict', e.message, e.code)
        throw e
      }
      return json(await getSubmission(d, [owner], b), 201)
    }
  }

  throw new Fail('not_found', 'No such endpoint. See the API reference.')
}

async function handle(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params
  return withKey(
    req,
    async (key) => {
      const url = new URL(req.url)
      let body: Record<string, unknown> = {}
      if (req.method === 'POST' || req.method === 'PATCH') {
        const text = await req.text()
        if (text.length > 20_000) return apiError('invalid_request', 'The request body is too large.')
        if (text) {
          try {
            const parsed: unknown = JSON.parse(text)
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
              return apiError('invalid_request', 'Send a JSON object.')
            body = parsed as Record<string, unknown>
          } catch {
            return apiError('invalid_request', 'The body is not valid JSON.')
          }
        }
      }
      // A retried write with the same Idempotency-Key gets the first answer back.
      const idem = req.method === 'GET' ? null : req.headers.get('idempotency-key')
      if (idem !== null && !/^[A-Za-z0-9_.:-]{8,128}$/.test(idem))
        return apiError('invalid_request', 'Idempotency-Key must be 8 to 128 letters, numbers, dots, dashes or underscores.')
      const fingerprint = `${req.method} ${path.join('/')} ${JSON.stringify(body)}`
      try {
        if (idem) {
          const prior = await idempotentAnswer(db(), key, idem, fingerprint)
          if (prior) {
            const res = json(prior.body, prior.status)
            res.headers.set('idempotent-replayed', 'true')
            return res
          }
        }
        const res = await route({ key, req, parts: path, body, url })
        if (idem && res.status < 500) {
          const answer = await res.clone().json()
          await saveIdempotentAnswer(db(), key, idem, fingerprint, res.status, answer)
        }
        return res
      } catch (e) {
        if (e instanceof Fail) return apiError(e.type, e.message, {}, e.code)
        if (e instanceof IntegrationError)
          return apiError(e.status === 404 ? 'not_found' : e.status === 409 ? 'conflict' : 'invalid_request', e.message, {}, e.code)
        if (e instanceof AccountError) return apiError('conflict', e.message, {}, e.code)
        if (e instanceof WhopError) return apiError('server_error', `The payout provider refused: ${e.message.slice(0, 160)}`)
        throw e
      }
    },
    ['integration'],
  )
}

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE }
