import { JsonLd } from '@/components/json-ld'
import { SERVICES } from '@/guides'
import { ArticleView } from '@/guides/view'
import { articleJsonLd, brandMetadata } from '@/lib/brand-seo'

export const dynamic = 'force-dynamic'
export const generateMetadata = () => brandMetadata('/services')

export default function ServicesPage() {
  return (
    <>
      <JsonLd data={articleJsonLd(SERVICES)} />
      <ArticleView article={SERVICES} />
    </>
  )
}
