import type { Metadata } from 'next'
import { ARTICLES, articlePath, type Article } from '@/guides'

// What search engines and link previews read about the brand site (maisondelites.com). Nothing here
// shows on the page. The words describe what the page already says; proof numbers stay out of it.

/** The brand site's public address, or null when it has no domain of its own (previews, tests). */
export function brandOrigin(): string | null {
  const host = process.env.BRAND_HOST?.trim().toLowerCase()
  return host ? `https://${host}` : null
}

/** Pages of the brand site that belong in search results. New public pages are added here. */
export const BRAND_PAGES: { path: string; title: string; description: string; updated?: string }[] = [
  {
    path: '/',
    title: "Personal Branding and Clipping Agency | Maison d'Élites",
    description:
      'Get seen by the people you want to reach. Personal branding coaching, done-for-you short videos and clipping campaigns for founders, brands and artists.',
  },
  {
    path: '/for-clients',
    title: "Start a Clipping Campaign | Maison d'Élites",
    description:
      'How a clipping campaign with Maison d’Élites works: agree the brief and budget, creators post, every post is reviewed, and you get a private report.',
  },
  {
    path: '/guides',
    title: 'Guides to Personal Branding, Reach and Clipping',
    description:
      'Plain guides on trial reels, personal branding, going viral and clipping campaigns, with real numbers from our own campaigns and our own account.',
  },
  {
    path: '/results',
    title: "Client Results and Case Studies | Maison d'Élites",
    description:
      'What happened for Hubert, Wale and Mannywellz, Kojo Blak, WYDE, Walmart and Winner Man: views, prices, what we did and what you can learn from it.',
  },
  // The guides and client results name themselves in src/guides.
  ...ARTICLES.map((a) => ({
    path: articlePath(a),
    title: a.metaTitle,
    description: a.description,
    updated: a.updated,
  })),
]

export function brandMetadata(path: string): Metadata {
  const page = BRAND_PAGES.find((p) => p.path === path)!
  const origin = brandOrigin()
  const image = { url: '/designed/share-brands.jpg', width: 1200, height: 630, alt: "Maison d'Élites" }
  return {
    ...(origin ? { metadataBase: new URL(origin), alternates: { canonical: path } } : {}),
    title: page.title,
    description: page.description,
    // Lets Google show the page's picture large; without this it may only use a small one.
    ...(page.updated ? { robots: { 'max-image-preview': 'large' as const } } : {}),
    openGraph: {
      type: page.updated ? 'article' : 'website',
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
        description:
          'Maison d’Élites helps founders, brands, artists and labels get attention: personal branding coaching, done-for-you content, clipping campaigns and clipping teams built inside companies.',
        sameAs: ['https://www.instagram.com/maisondelitesagency/'],
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: `${origin}/`,
        name: "Maison d'Élites",
        // Names Google may show instead when it does not pick the first one; the domain is its advised last choice.
        alternateName: ['MDE', 'maisondelites.com'],
        inLanguage: 'en',
        publisher: { '@id': org },
      },
      ...[
        [
          'Personal branding coaching',
          'Group and one-to-one coaching on content and personal branding, done with the client.',
        ],
        [
          'Done-for-you content',
          'Planning, scripting, editing and posting short videos for coaches, founders and brands.',
        ],
        [
          'Build and release',
          'Building a clipping team inside a company or record label, training it and handing it over.',
        ],
      ].map(([name, description]) => ({
        '@type': 'Service',
        name,
        description,
        url: `${origin}/services`,
        provider: { '@id': org },
      })),
      {
        '@type': 'Service',
        name: 'Clipping campaigns',
        serviceType: 'Clipping agency',
        url: `${origin}/services`,
        provider: { '@id': org },
        description:
          'A network of clippers turns a brand’s or artist’s content into short videos on TikTok, Instagram Reels and YouTube Shorts, billed on views that pass review.',
        audience: { '@type': 'BusinessAudience', name: 'Brands, artists and record labels' },
      },
    ],
  }
}

/** schema.org data for one guide or client result: the article and where it sits on the site. */
export function articleJsonLd(article: Article) {
  const origin = brandOrigin()
  if (!origin) return null
  const url = `${origin}${articlePath(article)}`
  const publisher = {
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: "Maison d'Élites",
    url: `${origin}/`,
    logo: `${origin}/designed/logo-nav-clear.png`,
  }
  const isServices = article.topic === 'What we do'
  const hub =
    article.topic === 'Client results' ? { name: 'Results', path: '/results' } : { name: 'Guides', path: '/guides' }
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': isServices ? 'WebPage' : 'Article',
        headline: article.title,
        description: article.description,
        datePublished: article.published,
        dateModified: article.updated,
        inLanguage: 'en',
        mainEntityOfPage: url,
        image: `${origin}/designed/share-brands.jpg`,
        author: publisher,
        publisher,
      },
      ...(isServices
        ? []
        : [
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: hub.name, item: `${origin}${hub.path}` },
                { '@type': 'ListItem', position: 2, name: article.title, item: url },
              ],
            },
          ]),
    ],
  }
}
