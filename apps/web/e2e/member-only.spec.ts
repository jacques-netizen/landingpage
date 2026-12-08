// A member who is not a clipper sees only the member area (owner, 2026-12-08: a coaching student found
// the clipping screens confusing). Clippers, with or without a membership, keep the clipper app.
import { expect, test } from '@playwright/test'
import postgres from 'postgres'
import { signUpNewCreator } from './helpers'
const sql = postgres(process.env.DATABASE_URL ?? 'postgres://postgres@localhost:5432/mde', {
  max: 1,
  onnotice: () => {},
})
test.afterAll(() => sql.end())
test('a member who is not a clipper sees only the member area', async ({ page }) => {
  const email = await signUpNewCreator(page, 'member')
  const [u] = await sql`select id from users where email = ${email}`
  await sql`insert into memberships (user_id, status, source) values (${u!.id}, 'active', 'staff')`
  for (const p of [
    '/campaigns',
    '/dashboard',
    '/wallet',
    '/my-campaigns',
    '/leaderboard',
    '/submissions',
    '/accounts',
  ]) {
    await page.goto(p)
    await page.waitForURL('**/member')
  }
  const menu = page.getByRole('navigation', { name: 'Member menu' })
  await expect(menu.getByRole('link', { name: 'Modules' })).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Earn as a clipper' })).toHaveCount(0)
  await page.goto('/profile')
  await expect(page.getByRole('navigation', { name: 'Member menu' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Wallet' })).toHaveCount(0)
  await page.goto('/notifications')
  await expect(page.getByRole('navigation', { name: 'Member menu' })).toBeVisible()
  // Once they clip (join a campaign), they keep both.
  const [c] = await sql`select id from campaigns where status = 'live' limit 1`
  await sql`insert into campaign_members (campaign_id, creator_id) values (${c!.id}, ${u!.id})`
  await page.goto('/campaigns')
  await expect(page).toHaveURL(/\/campaigns$/)
  await page.goto('/member')
  await expect(
    page.getByRole('navigation', { name: 'Member menu' }).getByRole('link', { name: 'Earn as a clipper' }),
  ).toBeVisible()
})
test('a clipper without a membership is unchanged', async ({ page }) => {
  await signUpNewCreator(page, 'plain')
  await page.goto('/wallet')
  await expect(page).toHaveURL(/\/wallet$/)
})
