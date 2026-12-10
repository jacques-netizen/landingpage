import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { writeMockState } from '@mde/platforms'
import postgres from 'postgres'
import { scriptPost, signInAs } from './helpers'

const sql = postgres(process.env.DATABASE_URL ?? 'postgres://postgres@localhost:5432/mde', {
  max: 1,
  onnotice: () => {},
})
test.afterAll(() => sql.end())

/** Make a key in Admin, Developers, the way staff do. */
async function makeKey(page: Page, kind: 'reporting' | 'integration') {
  await page.goto('/admin/developers')
  await page.getByLabel('Partner').fill(`E2E ${kind} ${Date.now()}`)
  await page.getByLabel('Kind of key').selectOption('live')
  await page.getByLabel('What it is for').selectOption(kind)
  // An integration key shows only its partner's own campaigns: here the client of "Sample music".
  if (kind === 'integration') await page.getByRole('checkbox', { name: 'Seed client 2' }).check()
  await page.getByRole('button', { name: 'Create key' }).click()
  const key = await page.getByRole('textbox', { name: 'New API key' }).inputValue()
  await page.getByRole('button', { name: 'Done' }).click()
  return { Authorization: `Bearer ${key}` }
}

const call = async (
  request: APIRequestContext,
  method: string,
  path: string,
  headers: Record<string, string>,
  data?: unknown,
) => {
  const res = await request.fetch(`/api/v1/integration/${path}`, { method, headers, data })
  return { status: res.status(), body: await res.json(), headers: res.headers() }
}

// The creator integration (owner, 2026-12-10): a partner app signs creators up, links their accounts,
// joins campaigns and submits posts through the API, and reads back views, money and payouts.
test('a partner app runs a creator from sign-up to a tracked submission through the API', async ({ page, request }) => {
  await signInAs(page, 'admin@seed.invalid')
  const auth = await makeKey(page, 'integration')
  const reporting = await makeKey(page, 'reporting')

  // Each kind of key opens only its own endpoints.
  expect((await call(request, 'GET', 'creators', reporting)).status).toBe(403)
  expect((await request.get('/api/v1/campaigns', { headers: auth })).status()).toBe(403)
  expect((await request.get('/api/v1/me', { headers: auth })).status()).toBe(200)

  // Sign-up, once per external id, replayed safely with an Idempotency-Key.
  const u = `${Date.now() % 1e8}`
  const signup = {
    external_id: `app-user-${u}`,
    username: `app${u}`,
    email: `app${u}@test.invalid`,
    terms_accepted: true,
  }
  const idem = { ...auth, 'Idempotency-Key': `signup-${u}` }
  const made = await call(request, 'POST', 'creators', idem, signup)
  expect(made.status).toBe(201)
  expect(made.body).toMatchObject({ object: 'creator', external_id: signup.external_id, username: signup.username })
  const replay = await call(request, 'POST', 'creators', idem, signup)
  expect(replay.headers['idempotent-replayed']).toBe('true')
  expect(replay.body.id).toBe(made.body.id)
  expect((await call(request, 'POST', 'creators', idem, { ...signup, username: 'other' })).status).toBe(409)
  expect(
    (await call(request, 'POST', 'creators', auth, { ...signup, external_id: `x-${u}`, terms_accepted: false })).body
      .error.code,
  ).toBe('terms_not_accepted')
  const creator = made.body.id as string
  expect((await call(request, 'GET', `creators/${signup.external_id}`, auth)).body.id).toBe(creator)

  // Link an account with a bio code.
  const handle = `appclip${u}`
  const acc = await call(request, 'POST', `creators/${creator}/accounts`, auth, { platform: 'tiktok', handle })
  expect(acc.status).toBe(201)
  expect(acc.body.bio_code).toMatch(/^MDE-[A-Z0-9]{4}$/)
  const notYet = await call(request, 'POST', `accounts/${acc.body.id}/verify`, auth)
  expect(notYet.body.verification_error).not.toBeNull()
  writeMockState({ profiles: { [`tiktok:${handle}`]: { bio: acc.body.bio_code, followers: 8000 } } })
  const verified = await call(request, 'POST', `accounts/${acc.body.id}/verify`, auth)
  expect(verified.body).toMatchObject({ status: 'verified', verification_error: null, bio_code: null })

  // Campaigns, joined with the rules version the creator was shown.
  const campaigns = (await call(request, 'GET', 'campaigns', auth)).body.data as {
    id: string
    title: string
    rules: { version: string } | null
  }[]
  const music = campaigns.find((c) => c.title === 'Sample music')!
  expect(music).toBeTruthy()
  expect(campaigns.find((c) => c.title === 'Sample clipping')).toBeUndefined()
  const stale = await call(request, 'POST', `campaigns/${music.id}/join`, auth, {
    creator_id: creator,
    rules_version: 'old',
  })
  expect(stale.body.error.code).toBe('rules_changed')
  const join = await call(request, 'POST', `campaigns/${music.id}/join`, auth, {
    creator_id: creator,
    rules_version: music.rules?.version,
  })
  expect(join.body).toMatchObject({ object: 'membership', joined: true })
  const [m] =
    await sql`select terms_version_id from campaign_members where campaign_id = ${music.id} and creator_id = ${creator}`
  expect(m!.terms_version_id).toBe(music.rules?.version ?? null)

  // Submit a post; the same checks run as in the app.
  const postUrl = scriptPost(handle, 'Clip for the integration test #ad')
  const sub = await call(request, 'POST', 'submissions', auth, {
    creator_id: creator,
    campaign_id: music.id,
    url: postUrl,
  })
  expect(sub.body.object).toBe('submission_result')
  expect(Array.isArray(sub.body.checks)).toBe(true)
  expect(sub.body.submission).toMatchObject({ object: 'submission', creator_id: creator, campaign_id: music.id })
  const list = await call(request, 'GET', `creators/${creator}/submissions`, auth)
  expect(list.body.data.map((s: { id: string }) => s.id)).toContain(sub.body.submission.id)
  expect((await call(request, 'GET', `submissions/${sub.body.submission.id}`, auth)).body.url).toBe(postUrl)

  // Money: whole cents, and no withdrawal before a payout method is set up.
  const earnings = await call(request, 'GET', `creators/${creator}/earnings`, auth)
  expect(earnings.body).toMatchObject({ object: 'earnings', currency: 'usd', available_cents: 0 })
  const w = await call(request, 'POST', `creators/${creator}/withdrawals`, auth, { amount_cents: 500 })
  expect(w.status).toBe(409)
  expect((await call(request, 'POST', `creators/${creator}/withdrawals`, auth, { amount_cents: 1.5 })).status).toBe(400)

  // Another key never sees this creator.
  const other = await makeKey(page, 'integration')
  expect((await call(request, 'GET', `creators/${creator}`, other)).status).toBe(404)
  expect((await call(request, 'GET', `submissions/${sub.body.submission.id}`, other)).status).toBe(404)

  // Webhooks take the integration events on an integration key.
  const hook = await request.post('/api/v1/webhooks', {
    headers: auth,
    data: { url: 'https://example.com/hook', events: ['submission.status_changed', 'earnings.updated'] },
  })
  expect(hook.status()).toBe(201)
  expect(
    (
      await request.post('/api/v1/webhooks', {
        headers: auth,
        data: { url: 'https://example.com/hook', events: ['clip.approved'] },
      })
    ).status(),
  ).toBe(400)
})
