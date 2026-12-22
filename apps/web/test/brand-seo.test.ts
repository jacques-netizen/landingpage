import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import robots from '../src/app/robots'
import sitemap from '../src/app/sitemap'
import { BRAND_PAGES, brandJsonLd, brandMetadata } from '../src/lib/brand-seo'
import { routeForHost } from '../src/server/hosts'

describe('what search engines read about the brand site', () => {
  beforeEach(() => vi.stubEnv('BRAND_HOST', 'maisondelites.com'))
  afterEach(() => vi.unstubAllEnvs())

  it('lists every page once, on the main domain, and that domain serves each one', () => {
    expect(sitemap().map((p) => p.url)).toEqual(['https://maisondelites.com/', 'https://maisondelites.com/for-clients'])
    const cfg = { brandHost: 'maisondelites.com', appHost: 'app.maisondelites.com' }
    for (const p of [...BRAND_PAGES.map((b) => b.path), '/robots.txt', '/sitemap.xml'])
      expect(routeForHost('maisondelites.com', p, '', cfg).kind, p).not.toBe('redirect')
    expect(robots().sitemap).toBe('https://maisondelites.com/sitemap.xml')
  })

  it('gives each page its own title and description, short enough to show in full', () => {
    expect(new Set(BRAND_PAGES.map((p) => p.title)).size).toBe(BRAND_PAGES.length)
    for (const p of BRAND_PAGES) {
      expect(p.title.length, p.title).toBeLessThanOrEqual(60)
      expect(p.description.length, p.description).toBeLessThanOrEqual(160)
      expect(brandMetadata(p.path).alternates?.canonical).toBe(p.path)
    }
  })

  it('claims no address when the brand site has no domain', () => {
    vi.stubEnv('BRAND_HOST', '')
    expect(sitemap()).toEqual([])
    expect(brandJsonLd('a@example.com')).toBeNull()
    expect(brandMetadata('/').alternates).toBeUndefined()
  })
})
