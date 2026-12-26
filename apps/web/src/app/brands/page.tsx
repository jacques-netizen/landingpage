import { brand } from '@mde/config'
import { JsonLd } from '@/components/json-ld'
import { brandJsonLd, brandMetadata } from '@/lib/brand-seo'
import { ClassicBrandHome } from './classic'
import { BrandHome } from './home'

export const dynamic = 'force-dynamic'
export const generateMetadata = () => brandMetadata('/')

export default function BrandsPage() {
  const creatorHomeHref = process.env.BRAND_HOST && process.env.APP_URL ? process.env.APP_URL : '/'
  const Home = process.env.BRAND_HOME === 'classic' ? ClassicBrandHome : BrandHome
  return (
    <>
      <JsonLd data={brandJsonLd(brand().contactEmail)} />
      <Home creatorHomeHref={creatorHomeHref} />
    </>
  )
}
