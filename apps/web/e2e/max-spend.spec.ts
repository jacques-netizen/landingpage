// Max spend (owner, 2026-12-09): finance and admins set a stop below a campaign's budget on its page.
import { expect, test } from '@playwright/test'
import postgres from 'postgres'
import { signInAs } from './helpers'

const sql = postgres(process.env.DATABASE_URL ?? 'postgres://postgres@localhost:5432/mde', {
  max: 1,
  onnotice: () => {},
})
test.afterAll(() => sql.end())

test('staff set, are refused above the budget, and remove a max spend', async ({ page }) => {
  const [c] = await sql`
    select id, budget_cents from campaigns where status = 'live' and not demo and deleted_at is null
    order by budget_cents desc limit 1`
  await signInAs(page, 'admin@seed.invalid')
  await page.goto(`/admin/campaigns/${c!.id}`)
  const box = page.getByRole('region', { name: 'Max spend' })
  await box.getByLabel('Max spend in dollars').fill('5')
  await box.getByRole('button', { name: 'Save max spend' }).click()
  await expect(box.getByText('Max spend set to $5.00.', { exact: false })).toBeVisible()
  expect(Number((await sql`select max_spend_cents from campaigns where id = ${c!.id}`)[0]!.max_spend_cents)).toBe(500)
  await box.getByLabel('Max spend in dollars').fill(String(Number(c!.budget_cents) / 100 + 1))
  await box.getByRole('button', { name: 'Save max spend' }).click()
  await expect(box.getByText('cannot be above the budget', { exact: false })).toBeVisible()
  await page.reload()
  await page.getByRole('region', { name: 'Max spend' }).getByRole('button', { name: 'Remove max' }).click()
  await expect(page.getByText('No max spend.', { exact: false })).toBeVisible()
  expect((await sql`select max_spend_cents from campaigns where id = ${c!.id}`)[0]!.max_spend_cents).toBeNull()
  const [a] =
    await sql`select count(*)::int as n from audit_log where action = 'campaign.max_spend' and entity_id = ${c!.id}`
  expect(a!.n).toBeGreaterThanOrEqual(2)
})
