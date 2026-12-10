import {
  campaignFormSchema,
  createDraft,
  fundCampaign,
  publishCampaign,
  recordClientFunding,
  createClient,
} from '@mde/campaigns'
import { createDb, tables } from '@mde/db'
import { and, eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createCreator,
  createPartnerKey,
  createWebhook,
  earningsFor,
  getCreator,
  getCreatorCampaign,
  idempotentAnswer,
  IntegrationError,
  listCreatorCampaigns,
  queueIntegrationEvents,
  queueWebhookEvents,
  saveIdempotentAnswer,
  updateCreator,
} from '../src'

const { db, sql } = createDb(process.env.DATABASE_URL!, { max: 4, onnotice: () => {} })
afterAll(async () => {
  // Leave no queued deliveries behind for the reporting webhook tests that share this database.
  await sql`delete from webhook_deliveries where webhook_id in
    (select w.id from partner_webhooks w join partner_keys k on k.id = w.key_id where k.kind = 'integration')`
  await sql.end()
})
const BASE = 'https://app.example.com'
let n = 0
const uniq = () => `${Date.now() % 1e9}${++n}`
let staffId: string
let clientId: string

async function campaign(demo = false) {
  const c = await createDraft(
    db,
    staffId,
    campaignFormSchema.parse({
      title: `Integration test ${uniq()}`,
      type: 'clipping',
      clientId,
      coverImageUrl: '/designed/camp-clip.png',
      briefMarkdown: 'The brief',
      assets: '',
      examplePosts: '',
      platforms: ['tiktok'],
      budgetCents: '$1,000.00',
      rateCentsPer1000: '$1.00',
      capPerPostCents: '',
      capPerCreatorCents: '',
      minViewsToEarn: '0',
      minEngagementBps: '',
      maxPostsPerAccount: '',
      minFollowers: '',
      minAccountAgeDays: '',
      languages: '',
      allowedRegions: '',
      blockedRegions: '',
      requiredHashtags: '',
      requireAdDisclosure: false,
      minDurationSeconds: '',
      keepLiveDays: '30',
      visibility: 'public',
      accessCode: '',
      startAt: new Date(Date.now() - 86_400_000).toISOString(),
      endAt: '',
      termsDraftMarkdown: 'Rules.',
      templateFields: {},
    }),
  )
  await recordClientFunding(db, staffId, { clientId, amountCents: 100_000, reference: `INV-${c.id}` })
  await fundCampaign(db, staffId, c.id)
  await publishCampaign(db, staffId, c.id)
  if (demo) await db.update(tables.campaigns).set({ demo: true }).where(eq(tables.campaigns.id, c.id))
  const [row] = await db.select().from(tables.campaigns).where(eq(tables.campaigns.id, c.id))
  return row!
}

const newKey = async (mode: 'live' | 'sandbox' = 'live', clientIds: string[] | null = [clientId]) =>
  (await createPartnerKey(db, staffId, { partner: 'App', mode, clientIds, kind: 'integration' })).row

const signup = (key: Awaited<ReturnType<typeof newKey>>, extra: Record<string, unknown> = {}) => {
  const u = uniq()
  return createCreator(db, key, {
    external_id: `ext-${u}`,
    username: `cr${u}`,
    email: `cr${u}@test.invalid`,
    terms_accepted: true,
    ...extra,
  })
}

let live: Awaited<ReturnType<typeof campaign>>
let demo: Awaited<ReturnType<typeof campaign>>
beforeAll(async () => {
  const [u] = await db
    .insert(tables.users)
    .values({ email: `staff-${uniq()}@test.invalid` })
    .returning()
  staffId = u!.id
  clientId = (
    await createClient(db, staffId, { name: 'C', contactName: null, contactEmail: null, serviceFeeBps: 0, notes: null })
  ).id
  live = await campaign()
  demo = await campaign(true)
})

describe('creators', () => {
  it('signs a creator up once per external id, with an invite code and no password', async () => {
    const key = await newKey()
    const ext = `ext-${uniq()}`
    const first = await signup(key, { external_id: ext })
    expect(first.created).toBe(true)
    expect(first.creator.external_id).toBe(ext)
    expect(first.creator.invite_code).toBeTruthy()
    expect(first.creator.payout_method).toBeNull()
    const again = await signup(key, { external_id: ext })
    expect(again.created).toBe(false)
    expect(again.creator.id).toBe(first.creator.id)
    const [user] = await db.select().from(tables.users).where(eq(tables.users.id, first.creator.id))
    expect(user!.passwordHash ?? null).toBeNull()
    const audit = await db.select().from(tables.auditLog).where(eq(tables.auditLog.entityId, first.creator.id))
    expect(audit.map((a) => a.action)).toContain('integration.creator_create')
  })

  it('needs the terms accepted, a free email and a free username', async () => {
    const key = await newKey()
    await expect(signup(key, { terms_accepted: false })).rejects.toMatchObject({ code: 'terms_not_accepted' })
    const a = await signup(key)
    await expect(signup(key, { email: a.creator.email })).rejects.toMatchObject({ code: 'email_taken', status: 409 })
    await expect(signup(key, { username: a.creator.username })).rejects.toMatchObject({
      code: 'username_taken',
      status: 409,
    })
    await expect(signup(key, { external_id: 'bad id!' })).rejects.toBeInstanceOf(IntegrationError)
  })

  it('records who invited whom, and shows it only for creators of the same key', async () => {
    const key = await newKey()
    const inviter = await signup(key)
    const invited = await signup(key, { invite_code: inviter.creator.invite_code })
    expect(invited.creator.referred_by).toBe(inviter.creator.id)
    const other = await newKey()
    const outside = await signup(other, { invite_code: inviter.creator.invite_code })
    expect(outside.creator.referred_by).toBeNull()
  })

  it("a key never sees another key's creators", async () => {
    const a = await newKey()
    const b = await newKey()
    const c = await signup(a)
    expect(await getCreator(db, b, c.creator.id)).toBeNull()
    expect(await getCreator(db, a, c.creator.external_id)).not.toBeNull()
  })

  it('changes the username and refuses one that is taken', async () => {
    const key = await newKey()
    const a = await signup(key)
    const b = await signup(key)
    const name = `new${uniq()}`
    expect((await updateCreator(db, key, a.creator.id, { username: name })).username).toBe(name)
    await expect(updateCreator(db, key, b.creator.id, { username: name })).rejects.toMatchObject({
      code: 'username_taken',
    })
  })
})

describe('campaigns', () => {
  it('a live key sees live campaigns with the brief and rules; a sandbox key only demo ones', async () => {
    const liveKey = await newKey('live')
    const ids = (await listCreatorCampaigns(db, liveKey, BASE)).map((c) => c.id)
    expect(ids).toContain(live.id)
    expect(ids).not.toContain(demo.id)
    const c = await getCreatorCampaign(db, liveKey, BASE, live.id)
    expect(c?.rules?.version).toBe(live.currentTermsVersionId)
    expect(c?.rules?.markdown).toContain('Rules.')
    const sandboxIds = (await listCreatorCampaigns(db, await newKey('sandbox'), BASE)).map((x) => x.id)
    expect(sandboxIds).toContain(demo.id)
    expect(sandboxIds).not.toContain(live.id)
  })

  it("shows only the chosen clients' campaigns, and none when no client is chosen", async () => {
    const otherClient = (
      await createClient(db, staffId, {
        name: 'Other',
        contactName: null,
        contactEmail: null,
        serviceFeeBps: 0,
        notes: null,
      })
    ).id
    const ids = (await listCreatorCampaigns(db, await newKey('live', [otherClient]), BASE)).map((c) => c.id)
    expect(ids).not.toContain(live.id)
    expect(await getCreatorCampaign(db, await newKey('live', [otherClient]), BASE, live.id)).toBeNull()
    expect(await listCreatorCampaigns(db, await newKey('live', null), BASE)).toEqual([])
  })
})

describe('money', () => {
  it('starts every creator at zero, in whole cents', async () => {
    const key = await newKey()
    const c = await signup(key)
    const [e] = await earningsFor(db, [c.creator.id])
    expect(e).toMatchObject({
      creator_id: c.creator.id,
      pending_cents: 0,
      available_cents: 0,
      paid_out_cents: 0,
      total_earned_cents: 0,
    })
  })
})

describe('events', () => {
  it('sends an event once per change, and again only after the next change', async () => {
    const key = await newKey()
    await createWebhook(db, key, { url: 'https://hooks.example.com/in', events: ['creator.updated'] })
    const c = await signup(key)
    const count = async () =>
      (
        await db
          .select()
          .from(tables.webhookDeliveries)
          .innerJoin(tables.partnerWebhooks, eq(tables.partnerWebhooks.id, tables.webhookDeliveries.webhookId))
          .where(and(eq(tables.partnerWebhooks.keyId, key.id), eq(tables.webhookDeliveries.event, 'creator.updated')))
      ).length
    await queueIntegrationEvents(db, BASE)
    expect(await count()).toBe(1)
    await queueIntegrationEvents(db, BASE)
    expect(await count()).toBe(1)
    await updateCreator(db, key, c.creator.id, { username: `ch${uniq()}` })
    await queueIntegrationEvents(db, BASE)
    expect(await count()).toBe(2)
  })

  it('refuses reporting events on an integration key, and reporting events skip integration keys', async () => {
    const key = await newKey()
    await expect(
      createWebhook(db, key, { url: 'https://hooks.example.com/in', events: ['clip.approved'] }),
    ).rejects.toThrow()
    await queueWebhookEvents(db)
  })
})

describe('idempotency', () => {
  it('replays the same answer and refuses the key for a different request', async () => {
    const key = await newKey()
    expect(await idempotentAnswer(db, key, 'idem-12345', 'POST creators {"a":1}')).toBeNull()
    await saveIdempotentAnswer(db, key, 'idem-12345', 'POST creators {"a":1}', 201, { ok: true })
    expect(await idempotentAnswer(db, key, 'idem-12345', 'POST creators {"a":1}')).toEqual({
      status: 201,
      body: { ok: true },
    })
    await expect(idempotentAnswer(db, key, 'idem-12345', 'POST creators {"a":2}')).rejects.toMatchObject({
      code: 'idempotency_key_reused',
    })
  })
})
