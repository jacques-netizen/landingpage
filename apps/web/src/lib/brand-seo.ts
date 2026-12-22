import type { Metadata } from 'next'

// What search engines and link previews read about the brand site (maisondelites.com). Nothing here
// shows on the page. The words describe what the page already says; proof numbers stay out of it.

/** The brand site's public address, or null when it has no domain of its own (previews, tests). */
export function brandOrigin(): string | null {
  const host = process.env.BRAND_HOST?.trim().toLowerCase()
  return host ? `https://${host}` : null
}

/** Pages of the brand site that belong in search results. New public pages are added here. */
export const BRAND_PAGES = [
  {
    path: '/',
    title: "Clipping Agency for Brands and Artists | Maison d'Élites",
    description:
      'Maison d’Élites runs clipping campaigns for brands, artists and labels. Clippers post your best moments on TikTok, Reels and Shorts. Pay for counted views.',
  },
  {
    path: '/for-clients',
    title: "Start a Clipping Campaign | Maison d'Élites",
    description:
      'How a clipping campaign with Maison d’Élites works: agree the brief and budget, creators post, every post is reviewed, and you get a private report.',
  },
] as const

export type BrandPath = (typeof BRAND_PAGES)[number]['path']

export function brandMetadata(path: BrandPath): Metadata {
  const page = BRAND_PAGES.find((p) => p.path === path)!
  const origin = brandOrigin()
  const image = { url: '/designed/share-brands.jpg', width: 1200, height: 630, alt: "Maison d'Élites" }
  return {
    ...(origin ? { metadataBase: new URL(origin), alternates: { canonical: path } } : {}),
    title: page.title,
    description: page.description,
    openGraph: {
      type: 'website',
      siteName: "Maison d'Élites",
      locale: 'en_US',
      title: page.title,
      description: page.description,
      ...(origin ? { url: path } : {}),
      images: [image],
    },
    twitter: { card: 'summary_large_image', title: page.title, description: page.description, images: [image.url] },
  }
}

/** schema.org data for the brand home page: who Maison d'Élites is and the service it sells. */
export function brandJsonLd(contactEmail: string) {
  const origin = brandOrigin()
  if (!origin) return null
  const org = `${origin}/#organization`
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': org,
        name: "Maison d'Élites",
        alternateName: ['Maison d’Élites', 'Maison d Elites', 'MDE'],
        url: `${origin}/`,
        logo: `${origin}/designed/logo-nav-clear.png`,
        email: contactEmail,
        description: BRAND_PAGES[0].description,
        sameAs: ['https://www.instagram.com/maisondelitesagency/'],
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: `${origin}/`,
        name: "Maison d'Élites",
        inLanguage: 'en',
        publisher: { '@id': org },
      },
      {
        '@type': 'Service',
        name: 'Clipping campaigns',
        serviceType: 'Clipping agency',
        url: `${origin}/`,
        provider: { '@id': org },
        description:
          'A network of clippers turns a brand’s or artist’s content into short videos on TikTok, Instagram Reels and YouTube Shorts, billed on views that pass review.',
        audience: { '@type': 'BusinessAudience', name: 'Brands, artists and record labels' },
      },
    ],
  }
}
