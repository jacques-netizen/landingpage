// Member billing through Whop (owner, 2026-12-06): signed webhook events for memberships and member
// campaign payments, against a real database. Also the approve path: a paid member campaign becomes a
// client and a draft campaign through the campaigns service, and no money moves.
import { createHmac, randomUUID } from 'node:crypto'
import postgres from 'postgres'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { runMigrations } from '../../../packages/db/src/migrate'

const SECRET = 'ws_member_test_secret'
const DB_URL = process.env.MEMBER_TEST_DATABASE_URL ?? 'postgres://postgres@localhost:5432/mde_test_member_c'
process.env.DATABASE_URL = DB_URL
process.env.WHOP_WEBHOOK_SECRET = SECRET
process.env.WHOP_API_KEY = 'test_key_never_used'
process.env.WHOP_COMPANY_ID = 'biz_test'
process.env.WHOP_MEMBER_PLAN_ID = 'plan_member'

type Route = typeof import('@/app/api/whop/webhook/route')
type Campaigns = typeof import('@/server/member-campaigns')
let POST: Route['POST']
let mc: Campaigns
let sql: postgres.Sql

const ids = { member: randomUUID(), granted: randomUUID(), admin: randomUUID(), other: randomUUID() }

async function prepareDatabase(url: string) {
  const admin = postgres(url.replace(/\/[^/]+$/, '/postgres'), { max: 1, onnotice: () => {} })
  const name = url.split('/').pop()!
  const exists = await admin`select 1 from pg_database where datname = ${name}`
  if (exists.length === 0) await admin.unsafe(`create database "${name}"`)
  await admin.end()
  const s = postgres(url, { max: 1, onnotice: () => {} })
  await s.unsafe('drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;')
  await s.end()
  await runMigrations(url)
}

beforeAll(async () => {
  await prepareDatabase(DB_URL)
  sql = postgres(DB_URL, { max: 2, onnotice: () => {} })
  await sql`insert into users (id, email, display_name) values
    (${ids.member}, 'member@test.invalid', 'Sam Member'),
    (${ids.granted}, 'granted@test.invalid', null),
    (${ids.admin}, 'admin@test.invalid', 'Staff'),
    (${ids.other}, 'other@test.invalid', null)`
  await sql`insert into staff_roles (user_id, role) values (${ids.admin}, 'admin')`
  ;({ POST } = await import('@/app/api/whop/webhook/route'))
  mc = await import('@/server/member-campaigns')
}, 120_000)

afterAll(async () => {
  await sql?.end()
})

let seq = 0
function signedRequest(event: unknown, opts: { secret?: string; ts?: number } = {}) {
  const body = JSON.stringify(event)
  const id = `msg_${++seq}`
  const ts = opts.ts ?? Math.floor(Date.now() / 1000)
  const sig = createHmac('sha256', opts.secret ?? SECRET)
    .update(`${id}.${ts}.${body}`)
    .digest('base64')
  return new Request('http://localhost/api/whop/webhook', {
    method: 'POST',
    headers: { 'webhook-id': id, 'webhook-timestamp': String(ts), 'webhook-signature': `v1,${sig}` },
    body,
  }) as unknown as Parameters<Route['POST']>[0]
}

const send = async (event: unknown) => (await POST(signedRequest(event))).status
const membership = async (userId: string) => (await sql`select * from memberships where user_id = ${userId}`)[0]
const countNotes = async (userId: string, kind: string) =>
  Number((await sql`select count(*) as n from notifications where user_id = ${userId} and kind = ${kind}`)[0]!.n)

function memEvent(type: string, data: Record<string, unknown>) {
  return { id: `msg_${randomUUID()}`, type, timestamp: new Date().toISOString(), account_id: 'biz_test', data }
}

describe('the webhook signature', () => {
  it('refuses an unsigned, wrongly signed or stale event and changes nothing', async () => {
    const e = memEvent('membership.activated', { id: 'mem_sig', status: 'active', metadata: { user_id: ids.other } })
    expect((await POST(signedRequest(e, { secret: 'ws_wrong' }))).status).toBe(401)
    expect((await POST(signedRequest(e, { ts: Math.floor(Date.now() / 1000) - 600 }))).status).toBe(401)
    const unsigned = new Request('http://localhost/api/whop/webhook', { method: 'POST', body: JSON.stringify(e) })
    expect((await POST(unsigned as never)).status).toBe(401)
    expect(await membership(ids.other)).toBeUndefined()
  })
})

describe('membership events', () => {
  it('activates a paid membership for the user in the metadata, once', async () => {
    const e = memEvent('membership.activated', {
      id: 'mem_A',
      status: 'active',
      variant_id: 'plan_member',
      current_period_end: '2027-01-06T00:00:00.000Z',
      metadata: { user_id: ids.member, purpose: 'membership' },
    })
    expect(await send(e)).toBe(200)
    expect(await send(e)).toBe(200) // Whop retries: nothing changes the second time
    const m = await membership(ids.member)
    expect(m).toMatchObject({ status: 'active', source: 'whop', whop_membership_id: 'mem_A' })
    expect(new Date(m!.current_period_end).toISOString()).toBe('2027-01-06T00:00:00.000Z')
    expect(await countNotes(ids.member, 'membership')).toBe(1)
  })

  it('reads the older payload shape (plan object, Unix renewal_period_end)', async () => {
    const e = memEvent('membership.updated', {
      id: 'mem_A',
      status: 'active',
      plan: { id: 'plan_member' },
      renewal_period_end: 1_800_000_000,
      metadata: { user_id: ids.member },
    })
    expect(await send(e)).toBe(200)
    expect(new Date((await membership(ids.member))!.current_period_end).getTime()).toBe(1_800_000_000_000)
  })

  it('moves to past due when a renewal payment fails, keeping access', async () => {
    await send(memEvent('payment.failed', { id: 'pay_fail1', membership_id: 'mem_A', status: 'open' }))
    expect((await membership(ids.member))!.status).toBe('past_due')
    await send(memEvent('membership.updated', { id: 'mem_A', status: 'active', variant_id: 'plan_member' }))
    expect((await membership(ids.member))!.status).toBe('active')
  })

  it('ignores a membership of another plan', async () => {
    await send(
      memEvent('membership.activated', {
        id: 'mem_other_plan',
        status: 'active',
        variant_id: 'plan_something_else',
        metadata: { user_id: ids.other },
      }),
    )
    expect(await membership(ids.other)).toBeUndefined()
  })

  it('refuses a new membership that does not name the plan at all (code review, 2026-12-06)', async () => {
    await send(
      memEvent('membership.activated', { id: 'mem_no_plan', status: 'active', metadata: { user_id: ids.other } }),
    )
    expect(await membership(ids.other)).toBeUndefined()
  })

  it('ignores an unknown user and a missing user id', async () => {
    await send(
      memEvent('membership.activated', { id: 'mem_ghost', status: 'active', metadata: { user_id: randomUUID() } }),
    )
    await send(memEvent('membership.activated', { id: 'mem_nometa', status: 'active' }))
    const n = await sql`select count(*) as n from memberships where whop_membership_id in ('mem_ghost','mem_nometa')`
    expect(Number(n[0]!.n)).toBe(0)
  })

  it('ends a membership when Whop deactivates it', async () => {
    await send(memEvent('membership.deactivated', { id: 'mem_A', status: 'canceled', variant_id: 'plan_member' }))
    expect((await membership(ids.member))!.status).toBe('cancelled')
    // Activated, payment failed, ended: one message each.
    expect(await countNotes(ids.member, 'membership')).toBe(3)
  })

  it('does not switch an ended membership back on from a late "updated" event, only from "activated"', async () => {
    expect((await membership(ids.member))!.status).toBe('cancelled')
    await send(memEvent('membership.updated', { id: 'mem_A', status: 'active', variant_id: 'plan_member' }))
    expect((await membership(ids.member))!.status).toBe('cancelled')
    await send(memEvent('membership.activated', { id: 'mem_A', status: 'active', variant_id: 'plan_member' }))
    expect((await membership(ids.member))!.status).toBe('active')
    await send(memEvent('membership.deactivated', { id: 'mem_A', status: 'canceled', variant_id: 'plan_member' }))
    expect((await membership(ids.member))!.status).toBe('cancelled')
  })

  it('never cancels a staff grant for a different Whop membership, or for its own', async () => {
    await sql`insert into memberships (user_id, status, source, granted_by) values (${ids.granted}, 'active', 'staff', ${ids.admin})`
    // A Whop membership this row does not hold.
    await send(
      memEvent('membership.deactivated', {
        id: 'mem_unrelated',
        status: 'canceled',
        metadata: { user_id: ids.granted },
      }),
    )
    expect(await membership(ids.granted)).toMatchObject({ status: 'active', source: 'staff' })
    // They also pay through Whop: the staff grant stays, the Whop membership is noted.
    await send(
      memEvent('membership.activated', {
        id: 'mem_G',
        status: 'active',
        variant_id: 'plan_member',
        metadata: { user_id: ids.granted },
      }),
    )
    expect(await membership(ids.granted)).toMatchObject({
      status: 'active',
      source: 'staff',
      whop_membership_id: 'mem_G',
    })
    await send(memEvent('membership.deactivated', { id: 'mem_G', status: 'canceled' }))
    expect(await membership(ids.granted)).toMatchObject({ status: 'active', source: 'staff', whop_membership_id: null })
  })
})

async function newRequest(budgetCents: number) {
  return mc.createSelfServeRequest((await import('@mde/db')).db(), ids.member, {
    title: 'Launch clips',
    brief: 'Clip the launch video.',
    contentUrl: 'https://example.com/folder',
    platforms: ['tiktok', 'instagram'],
    budgetCents,
    rateCentsPer1000: 150,
  })
}
const request = async (id: string) => (await sql`select * from member_campaign_requests where id = ${id}`)[0]!
const payment = (requestId: string, total: unknown, extra: Record<string, unknown> = {}) =>
  memEvent('payment.succeeded', {
    id: `pay_${requestId.slice(0, 8)}`,
    status: 'paid',
    total,
    metadata: { member_campaign_request_id: requestId, user_id: ids.member, purpose: 'member_campaign' },
    ...extra,
  })

describe('member campaign payments', () => {
  it('saves the request with the fee frozen and the split in whole cents', async () => {
    const r = await newRequest(123_456)
    expect(r).toMatchObject({
      status: 'awaiting_payment',
      feeBps: 2000,
      feeCents: 24_691,
      creatorBudgetCents: 98_765,
    })
  })

  it('refuses a budget below the minimum', async () => {
    await expect(newRequest(49_999)).rejects.toThrow()
  })

  it('marks the request paid only on the exact amount and currency, once', async () => {
    const r = await newRequest(50_000)
    // Wrong amount, wrong currency, unreadable: not paid, staff told.
    await send(payment(r.id, { amount: '499.99', currency: 'usd', decimals: 2 }))
    await send(payment(r.id, { amount: '500.00', currency: 'eur', decimals: 2 }))
    await send(payment(r.id, { amount: '500.001', currency: 'usd' }))
    expect((await request(r.id)).status).toBe('awaiting_payment')
    expect(await countNotes(ids.admin, 'campaign_event')).toBeGreaterThanOrEqual(3)
    // The exact amount: paid. Sent twice: one audit row, one member notification.
    const ok = payment(r.id, { amount: '500.00', currency: 'usd', decimals: 2 })
    expect(await send(ok)).toBe(200)
    expect(await send(ok)).toBe(200)
    const after = await request(r.id)
    expect(after).toMatchObject({ status: 'paid', whop_payment_id: `pay_${r.id.slice(0, 8)}` })
    expect(after.paid_at).not.toBeNull()
    const audits =
      await sql`select count(*) as n from audit_log where entity_id = ${r.id} and action = 'member_campaign.paid'`
    expect(Number(audits[0]!.n)).toBe(1)
  })

  it('reads the older shape: total as a number with the currency beside it', async () => {
    const r = await newRequest(75_050)
    await send(payment(r.id, 750.5, { currency: 'usd' }))
    expect((await request(r.id)).status).toBe('paid')
  })

  it('leaves a paid request alone when a second payment arrives, and tells staff', async () => {
    const r = await newRequest(60_000)
    await send(payment(r.id, { amount: '600.00', currency: 'usd' }))
    await send(payment(r.id, { amount: '600.00', currency: 'usd' }, { id: 'pay_second' }))
    expect(await request(r.id)).toMatchObject({ status: 'paid', whop_payment_id: `pay_${r.id.slice(0, 8)}` })
    const a =
      await sql`select count(*) as n from audit_log where entity_id = ${r.id} and action = 'member_campaign.second_payment'`
    expect(Number(a[0]!.n)).toBe(1)
  })

  it('ignores an unknown request and a payment with someone else in the metadata', async () => {
    expect(await send(payment(randomUUID(), { amount: '500.00', currency: 'usd' }))).toBe(200)
    const r = await newRequest(50_000)
    await send(
      memEvent('payment.succeeded', {
        id: 'pay_wronguser',
        status: 'paid',
        total: { amount: '500.00', currency: 'usd' },
        metadata: { member_campaign_request_id: r.id, user_id: ids.other },
      }),
    )
    expect((await request(r.id)).status).toBe('awaiting_payment')
  })
})

describe('staff review', () => {
  let d: import('@mde/db').Db
  beforeEach(async () => {
    d = (await import('@mde/db')).db()
  })

  it('needs a reference to mark a request paid by hand', async () => {
    const r = await newRequest(50_000)
    await expect(mc.markPaidByHand(d, ids.admin, r.id, { reference: ' ' })).rejects.toThrow(/reference/)
    await mc.markPaidByHand(d, ids.admin, r.id, { reference: 'INV-1001' })
    expect((await request(r.id)).status).toBe('paid')
  })

  it('approves a paid request into a client and a draft campaign, without moving money', async () => {
    const ledgerBefore = Number((await sql`select count(*) as n from ledger_transactions`)[0]!.n)
    const r = await newRequest(123_456)
    await mc.markPaidByHand(d, ids.admin, r.id, { reference: 'INV-2002' })
    await expect(mc.approveRequest(d, ids.admin, r.id, { note: '', rateCentsPer1000: 100 })).rejects.toThrow(/note/)
    const out = await mc.approveRequest(d, ids.admin, r.id, { note: 'Looks good.', rateCentsPer1000: 120 })
    const after = await request(r.id)
    expect(after).toMatchObject({ status: 'approved', campaign_id: out.campaignId, rate_cents_per_1000: 120 })
    const [c] = await sql`select * from campaigns where id = ${out.campaignId}`
    expect(c).toMatchObject({ status: 'draft', client_id: out.clientId, title: 'Launch clips', type: 'clipping' })
    expect(Number(c!.budget_cents)).toBe(98_765)
    expect(c!.rate_cents_per_1000).toBe(120)
    expect(c!.platforms).toEqual(['tiktok', 'instagram'])
    const [client] = await sql`select * from clients where id = ${out.clientId}`
    expect(client).toMatchObject({ service_fee_bps: 0, contact_email: 'member@test.invalid' })
    const audits =
      await sql`select action from audit_log where entity_id in (${r.id}, ${out.campaignId}, ${out.clientId})`
    expect(audits.map((a) => a.action)).toEqual(
      expect.arrayContaining(['member_campaign.approve', 'campaign.create', 'client.create']),
    )
    expect(Number((await sql`select count(*) as n from ledger_transactions`)[0]!.n)).toBe(ledgerBefore)
    // Approving again is refused.
    await expect(mc.approveRequest(d, ids.admin, r.id, { note: 'Again', rateCentsPer1000: 120 })).rejects.toThrow()

    // The member's next approved campaign reuses their client.
    const r2 = await newRequest(50_000)
    await mc.markPaidByHand(d, ids.admin, r2.id, { reference: 'INV-2003' })
    const out2 = await mc.approveRequest(d, ids.admin, r2.id, { note: 'Fine.', rateCentsPer1000: 100 })
    expect(out2.clientId).toBe(out.clientId)

    // When staff put the campaign live, the request shows Live and the member is told once.
    await sql`update campaigns set status = 'live' where id = ${out.campaignId}`
    const before = await countNotes(ids.member, 'campaign_event')
    expect(await mc.syncLive(d)).toBe(1)
    expect(await mc.syncLive(d)).toBe(0)
    expect((await request(r.id)).status).toBe('live')
    expect(await countNotes(ids.member, 'campaign_event')).toBe(before + 1)
  })

  it('rejects a paid request, then records the refund as a separate step', async () => {
    const r = await newRequest(50_000)
    await mc.markPaidByHand(d, ids.admin, r.id, { reference: 'INV-3003' })
    await expect(mc.markRefunded(d, ids.admin, r.id, { note: 'early' })).rejects.toThrow()
    const out = await mc.rejectRequest(d, ids.admin, r.id, { note: 'Not a fit for clipping.' })
    expect(out.needsRefund).toBe(true)
    expect((await request(r.id)).status).toBe('rejected')
    await mc.markRefunded(d, ids.admin, r.id, { note: 'Whop refund r_123' })
    expect((await request(r.id)).status).toBe('refunded')
    const actions = (await sql`select action from audit_log where entity_id = ${r.id} order by id`).map((a) => a.action)
    expect(actions).toEqual([
      'member_campaign.create',
      'member_campaign.paid',
      'member_campaign.reject',
      'member_campaign.refund',
    ])
  })

  it('takes a done-for-you application and lets staff mark it contacted', async () => {
    const before = await countNotes(ids.admin, 'campaign_event')
    const r = await mc.createLargeApplication(d, ids.member, {
      company: 'Acme',
      goal: 'Reach new customers.',
      budgetRange: '$5,000 to $8,000',
      contact: '+1 555 0100',
      link: '',
    })
    expect(r).toMatchObject({ kind: 'large', status: 'submitted' })
    expect(await countNotes(ids.admin, 'campaign_event')).toBe(before + 1)
    await expect(mc.approveRequest(d, ids.admin, r.id, { note: 'x', rateCentsPer1000: 100 })).rejects.toThrow()
    await mc.markContacted(d, ids.admin, r.id, { note: 'Called them, proposal sent.' })
    expect((await request(r.id)).status).toBe('contacted')
  })
})
