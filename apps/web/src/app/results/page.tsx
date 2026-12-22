import { RESULTS } from '@/guides'
import { ArticleList, HubView } from '@/guides/view'
import { brandMetadata } from '@/lib/brand-seo'

export const dynamic = 'force-dynamic'
export const generateMetadata = () => brandMetadata('/results')

export default function ResultsPage() {
  return (
    <HubView
      active="results"
      title="What happened for our clients"
      lead="Real campaigns and personal brands, with the numbers, what we did and what you can take from it."
    >
      <ArticleList articles={RESULTS} />
    </HubView>
  )
}
