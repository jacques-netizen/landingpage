// Partner links (owner, 2026-12-21: "set up a referral link system", for communities like ClipLaunch).
// Tracking only: an admin makes a link, a clipper signs up and joins through it, and the admin sees it.
import { expect, test } from '@playwright/test'
import postgres from 'postgres'
import { signInAs } from './helpers'

const sql = postgres(process.env.DATABASE_URL ?? 'postgres://postgres@localhost:5432/mde', {
  max: 1,
  onnotice: () => {},
})
test.afterAll(() => sql.end())

test('a partner link counts the clippers who sign up and join through it', async ({ page, browser }) => {
  const partner = `ClipLaunch ${Date.now() % 1e6}`
  const [camp] = await sql`select id, title from campaigns where title = 'Sample music' and status = 'live'`
  await signInAs(page, 'admin@seed.invalid')
  await page.goto('/admin/partner-links')
  await page.getByLabel('Partner').fill(partner)
  await page.getByRole('button', { name: 'Create link' }).click()
  const general = (await page.getByRole('status').locator('code').innerText()).trim()
  await page.getByLabel('Partner').fill(partner)
  await page.getByLabel('For').selectOption(camp!.id)
  await page.getByRole('button', { name: 'Create link' }).click()
  await expect(page.getByRole('status').locator('code')).not.toHaveText(general)
  const forCampaign = (await page.getByRole('status').locator('code').innerText()).trim()
  expect(general).toMatch(/\/p\/cliplaunch-\d+$/)
  expect(forCampaign).toContain('-sample-music')

  // A clipper opens the general link, signs up, then opens the campaign link and joins.
  const guest = await (await browser.newContext()).newPage()
  await guest.goto(new URL(general).pathname)
  await guest.waitForURL('**/sign-up')
  const email = `partner-${Date.now()}@test.invalid`
  await guest.getByLabel('Username', { exact: true }).fill(`pl${Date.now() % 1e9}`)
  await guest.getByLabel('Email', { exact: true }).fill(email)
  await guest.getByLabel('Password', { exact: true }).fill('a long test password')
  await guest.getByRole('checkbox', { name: 'I agree to the terms of use and the privacy policy.' }).check()
  await guest.getByRole('button', { name: 'Create account' }).click()
  await guest.waitForURL('**/campaigns')
  await guest.goto(new URL(forCampaign).pathname)
  await guest.waitForURL(`**/campaigns/${camp!.id}`)
  await guest.getByRole('button', { name: 'Join campaign' }).click()
  await expect(guest.getByText('You have joined this campaign.')).toBeVisible()

  const [u] = await sql`select u.id, l.code from users u join partner_links l on l.id = u.partner_link_id
    where u.email = ${email}`
  expect(u!.code).toBe(new URL(general).pathname.split('/').pop())
  const [m] = await sql`select l.code from campaign_members m join partner_links l on l.id = m.partner_link_id
    where m.creator_id = ${u!.id} and m.campaign_id = ${camp!.id}`
  expect(m!.code).toBe(new URL(forCampaign).pathname.split('/').pop())

  // The admin sees one sign-up on the general link and one join on the campaign link.
  await page.reload()
  const cards = page.getByRole('listitem').filter({ hasText: partner })
  const card = (text: string) => cards.filter({ has: page.locator('code', { hasText: text }) })
  await expect(card(general).locator('dd').first()).toHaveText('1')
  await expect(card(forCampaign).locator('dd').nth(1)).toHaveText('1')
  await expect(card(forCampaign).getByText(camp!.title)).toBeVisible()
  const [audit] = await sql`select count(*)::int as n from audit_log where action = 'partner_link.create'
    and after->>'partner' = ${partner}`
  expect(audit!.n).toBe(2)
})
