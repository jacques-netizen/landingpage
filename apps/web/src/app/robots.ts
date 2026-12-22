import type { MetadataRoute } from 'next'
import { brandOrigin } from '@/lib/brand-seo'

export const dynamic = 'force-dynamic'

/** Search engines may read the public pages; staff and API addresses are not for them. */
export default function robots(): MetadataRoute.Robots {
  const origin = brandOrigin()
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] },
    ...(origin ? { sitemap: `${origin}/sitemap.xml` } : {}),
  }
}
