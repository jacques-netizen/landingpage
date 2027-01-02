// One guide or client result on the brand site (maisondelites.com/guides, /results). The words are plain
// data so a page can be added or fixed without touching the layout. Text may hold **bold** and [links](url).

export type Block =
  | { h: string }
  | { p: string }
  | { ul: string[] }
  | { ol: string[] }
  | { table: { caption: string; head: string[]; rows: string[][] } }
  | { video: { id: string; title: string } }
  | { chart: 'reels' }
  | { calculator: true }
  | { checker: true }
  | { stuck: true }
  | { followers: true }
  | { bio: true }
  | { clients: true }
  | { brief: true }
  | { hooks: true }
  | { pillars: true }
  | { coach: true }
  | { moments: true }
  | { quiet: true }
  | { insights: true }
  | { pace: true }

export type Topic =
  'Reach on Instagram' | 'Personal branding' | 'Clipping campaigns' | 'For clippers' | 'Client results' | 'What we do'
export type Cta = 'general' | 'campaign' | 'branding' | 'clipper'

export type Article = {
  slug: string
  topic: Topic
  /** The h1. */
  title: string
  /** The title in search results, 60 characters at most. */
  metaTitle: string
  /** The description in search results, 160 characters at most. */
  description: string
  /** The short answer, shown first. */
  answer: string
  published: string
  updated: string
  blocks: Block[]
  questions?: [string, string][]
  sources?: [string, string][]
  /** Paths of pages to read next. */
  next: string[]
  cta: Cta
}
