import { brand } from '@mde/config'
import { BrandsClient } from './brands-client'
import { JsonLd } from '@/components/json-ld'
import { brandJsonLd, brandMetadata } from '@/lib/brand-seo'
import { loadContentOverrides } from '@/lib/content'

export const dynamic = 'force-dynamic'
export const generateMetadata = () => brandMetadata('/')

export default async function BrandsPage() {
  const overrides = await loadContentOverrides('brands')
  const b = brand()
  const jsonLd = brandJsonLd(b.contactEmail)
  return (
    <>
      <JsonLd data={jsonLd} />
      <BrandsClient
        overrides={overrides}
        contactEmail={b.contactEmail}
        supportHref={b.supportDiscordUrl ?? '/help'}
        creatorHomeHref={process.env.BRAND_HOST && process.env.APP_URL ? process.env.APP_URL : '/'}
      />
    </>
  )
}
