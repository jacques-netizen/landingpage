import type { MetadataRoute } from 'next'
import { BRAND_PAGES, brandOrigin } from '@/lib/brand-seo'

// Read at request time: BRAND_HOST is set on the server, not during the build.
export const dynamic = 'force-dynamic'

/** The brand site's pages for search engines (maisondelites.com/sitemap.xml). */
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = brandOrigin()
  return origin
    ? BRAND_PAGES.map((p) => ({ url: `${origin}${p.path}`, ...(p.updated ? { lastModified: p.updated } : {}) }))
    : []
}
