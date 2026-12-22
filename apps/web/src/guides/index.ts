import { BRANDING } from './branding'
import { CLIPPING } from './clipping'
import { REACH } from './reach'
import { RESULTS } from './results'
import type { Article, Topic } from './types'

export type { Article, Block, Cta, Topic } from './types'

export const GUIDES: Article[] = [...REACH, ...BRANDING, ...CLIPPING]
export { RESULTS }

export const GUIDE_TOPICS: Topic[] = ['Reach on Instagram', 'Personal branding', 'Clipping campaigns', 'For clippers']

export const articlePath = (a: Article) => `${a.topic === 'Client results' ? '/results' : '/guides'}/${a.slug}`

export const ARTICLES: Article[] = [...GUIDES, ...RESULTS]

export const articleAt = (path: string) => ARTICLES.find((a) => articlePath(a) === path)
