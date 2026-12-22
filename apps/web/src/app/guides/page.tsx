import { GUIDES, GUIDE_TOPICS } from '@/guides'
import { ArticleList, HubView } from '@/guides/view'
import { brandMetadata } from '@/lib/brand-seo'

export const dynamic = 'force-dynamic'
export const generateMetadata = () => brandMetadata('/guides')

export default function GuidesPage() {
  return (
    <HubView
      active="guides"
      title="Get seen, and make it count"
      lead="Plain guides about reach, personal brands and clipping. The numbers come from our own campaigns and our founder’s own account, including the videos that failed."
    >
      {GUIDE_TOPICS.map((t) => (
        <ArticleList key={t} title={t} articles={GUIDES.filter((g) => g.topic === t)} />
      ))}
    </HubView>
  )
}
