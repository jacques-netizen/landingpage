// The team's to-do list (owner, 2026-12-09): referral links, a ban button on the clipper's page, and
// payout controls (set a withdrawal to $0, or mark it paid without sending money).
import { expect, test } from '@playwright/test'
import postgres from 'postgres'
import { signInAs, signUpNewCreator } from './helpers'

const sql = postgres(process.env.DATABASE_URL ?? 'postgres://postgres@localhost:5432/mde', {
  max: 1,
  onnotice: () => {},
})
test.afterAll(() => sql.end())

test('an invite link records who invited a new clipper, and both see it', async ({ page, browser }) => {
  const inviterEmail = await signUpNewCreator(page, 'inviter')
  await page.goto('/profile')
  const panel = page.getByRole('region', { name: 'Invite clippers' })
  const link = (await panel.locator('code').innerText()).trim()
  expect(link).toMatch(/\/invite\/[a-z0-9]{6,20}$/)

  const guest = await (await browser.newContext()).newPage()
  await guest.goto(new URL(link).pathname)
  await guest.waitForURL('**/sign-up')
  const email = `invitee-${Date.now()}@test.invalid`
  await guest.getByLabel('Username', { exact: true }).fill(`inv${Date.now() % 1e9}`)
  await guest.getByLabel('Email', { exact: true }).fill(email)
  await guest.getByLabel('Password', { exact: true }).fill('a long test password')
  await guest.getByRole('checkbox', { name: 'I agree to the terms of use and the privacy policy.' }).check()
  await guest.getByRole('button', { name: 'Create account' }).click()
  await guest.waitForURL('**/campaigns')
  const [inviter] = await sql`select id from users where email = ${inviterEmail}`
  const [invitee] = await sql`select referred_by from users where email = ${email}`
  expect(invitee!.referred_by).toBe(inviter!.id)
  await guest.goto('/profile')
  await expect(guest.getByText('link.', { exact: false }).first()).toBeVisible()

  await page.reload()
  await expect(page.getByRole('region', { name: 'Invite clippers' }).getByText('1', { exact: true })).toBeVisible()
})

test('admins ban and unban a clipper from the top of their page', async ({ page }) => {
  const email = await signUpNewCreator(page, 'banme')
  const [u] = await sql`select id from users where email = ${email}`
  await signInAs(page, 'admin@seed.invalid')
  await page.goto(`/admin/creators/${u!.id}`)
  await page.getByRole('button', { name: 'Ban', exact: true }).click()
  await page.getByRole('button', { name: 'Confirm ban' }).click()
  await expect(page.getByText('Banned. They cannot submit posts or withdraw.')).toBeVisible()
  expect((await sql`select status from users where id = ${u!.id}`)[0]!.status).toBe('suspended')
  await page.reload()
  await page.getByRole('button', { name: 'Unban', exact: true }).click()
  await page.getByRole('button', { name: 'Confirm unban' }).click()
  await expect(page.getByText('Unbanned.')).toBeVisible()
  expect((await sql`select status from users where id = ${u!.id}`)[0]!.status).toBe('active')
})

test('a withdrawal can be set to $0, returning the money to the clipper', async ({ page }) => {
  const email = await signUpNewCreator(page, 'zero')
  const [me] = await sql`select id, username from users where email = ${email}`
  await signInAs(page, 'admin@seed.invalid')
  await page.goto('/admin/credits')
  await page.getByLabel('Username or email').fill(`@${me!.username}`)
  await page.getByLabel('Amount').fill('20')
  await page.getByLabel('Reason').fill('Test')
  await page.getByRole('button', { name: 'Credit user' }).click()
  await expect(page.getByText('Credited $20.00', { exact: false })).toBeVisible()
  await sql`update creator_profiles set payout_provider = 'crypto', payout_provider_ref = 'USDT|tron|TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE', payout_status = 'verified' where user_id = ${me!.id}`
  await signInAs(page, email)
  await page.goto('/wallet')
  await page.waitForLoadState('networkidle')
  await page.getByRole('link', { name: /^Withdraw\s*→/ }).click()
  await page.getByRole('dialog', { name: 'Withdraw' }).getByRole('button', { name: 'Request withdrawal' }).click()
  await expect(page.getByText('Verifying').first()).toBeVisible()

  await signInAs(page, 'admin@seed.invalid')
  await page.goto('/admin/payouts')
  const row = page.getByRole('region').filter({ hasText: email })
  await row.getByRole('button', { name: 'Set to $0' }).click()
  await expect(row).toHaveCount(0)
  const [w] = await sql`select status from withdrawals where creator_id = ${me!.id}`
  expect(w!.status).toBe('failed')
  const [bal] = await sql`
    select coalesce(sum(e.amount_cents), 0)::int as b from ledger_entries e join ledger_accounts a on a.id = e.account_id
    where a.kind = 'creator_available' and a.owner_id = ${me!.id}`
  expect(bal!.b).toBe(2_000)
})
