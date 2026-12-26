// Captures the owner-approved phone layouts (390px) of the designed screens into the locked
// reference set. The mockups have no phone layout, so these references come from the product.
// Run ONLY when the owner has approved a phone layout in writing (see CLAUDE.md):
//   pnpm build && DESIGN_STATES=1 pnpm start -p 3100   (in another terminal, with the dev database seeded)
//   node scripts/capture-phone-references.mjs --owner-approved
import { chromium } from '@playwright/test'
import path from 'node:path'

if (!process.argv.includes('--owner-approved')) {
  console.error('Refusing to write locked references without --owner-approved.')
  process.exit(1)
}
const OUT = path.resolve(import.meta.dirname, '../../../docs/design/reference-screens')
const BASE = process.env.BASE_URL ?? 'http://localhost:3100'

const browser = await chromium.launch()
async function shot(route, name, tab, theme, width = 390) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  if (theme) await page.context().addCookies([{ name: 'mde_theme', value: theme, url: BASE }])
  await page.goto(BASE + route, { waitUntil: 'networkidle' })
  for (const t of [tab ?? []].flat()) await page.getByText(t, { exact: true }).first().click()
  await page.evaluate(() => globalThis.document.fonts.ready)
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(OUT, `${name}-${width}.png`), fullPage: true, animations: 'disabled' })
  console.log(`${name}-${width}.png`)
  await page.close()
}
// Home without the Campaigns / Wallet pill (owner's written request, 2026-10-07): from the product at
// every width.
for (const w of [1440, 1024, 390]) await shot('/', 'creator-home', undefined, undefined, w)
for (const [tab, slug] of [
  ['Walmart', 'walmart'],
  ['Wale', 'wale'],
  ['Kojo Blak', 'kojo-blak'],
  ['Jake & Logan Paul', 'jake-logan-paul'],
]) {
  await shot('/design-states/brands', `platform-brands-${slug}`, tab)
}
// The campaigns screen and the wallet are captured from the product at every width: on 2026-10-07 the
// owner asked in writing for the creator app's one menu on both and the wallet inside the campaigns
// screen's frame, so the mockup no longer shows them as they ship.
const APP_WIDTHS = [1440, 1024, 390]
// Campaigns screen, both themes, every state (approved by the owner on 2026-10-05).
const BROWSE_VIEWS = [
  ['data', '/campaigns'],
  ['empty', '/design-states/browse?state=empty'],
  ['loading', '/design-states/browse?state=loading'],
  ['error', '/design-states/browse?state=error'],
]
for (const theme of ['dark', 'light']) {
  for (const [view, route, filters] of BROWSE_VIEWS) {
    const url = route.includes('?') ? `${route}&theme=${theme}` : route
    for (const w of APP_WIDTHS) await shot(url, `creator-browse-${theme}-${view}`, filters, theme, w)
  }
}
// Wallet, both themes, every state (approved by the owner on 2026-10-05). Rendered from the
// mockup's sample numbers, as the visual tests do.
for (const theme of ['dark', 'light']) {
  for (const [view, state] of [
    ['data-overview', 'data'],
    ['data-withdrawals', 'withdrawals'],
    ['empty', 'empty'],
    ['loading', 'loading'],
    ['error', 'error'],
    ['withdraw-done', 'done'],
  ]) {
    for (const w of APP_WIDTHS) {
      await shot(
        `/design-states/wallet?state=${state}&theme=${theme}`,
        `creator-wallet-${theme}-${view}`,
        undefined,
        theme,
        w,
      )
    }
  }
}
await browser.close()
