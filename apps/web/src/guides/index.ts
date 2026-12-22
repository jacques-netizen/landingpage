import { BRANDING } from './branding'
import { CLIPPING } from './clipping'
import { REACH } from './reach'
import { RESULTS } from './results'
import { SERVICES } from './services'
import type { Article, Topic } from './types'

export type { Article, Block, Cta, Topic } from './types'

export const GUIDES: Article[] = [...REACH, ...BRANDING, ...CLIPPING]
export { RESULTS, SERVICES }

export const GUIDE_TOPICS: Topic[] = ['Reach on Instagram', 'Personal branding', 'Clipping campaigns', 'For clippers']

export const articlePath = (a: Article) =>
  a.topic === 'What we do' ? '/services' : `${a.topic === 'Client results' ? '/results' : '/guides'}/${a.slug}`

export const ARTICLES: Article[] = [SERVICES, ...GUIDES, ...RESULTS]

export const articleAt = (path: string) => ARTICLES.find((a) => articlePath(a) === path)
