import { brand } from '@mde/config'
import { loadContentOverrides } from '@/lib/content'
import { BrandsClient } from './brands-client'

/** The home page until 2026-12-26, from the mockups. Shown again when BRAND_HOME is set to "classic". */
export async function ClassicBrandHome({ creatorHomeHref }: { creatorHomeHref: string }) {
  const overrides = await loadContentOverrides('brands')
  const b = brand()
  return (
    <BrandsClient
      overrides={overrides}
      contactEmail={b.contactEmail}
      supportHref={b.supportDiscordUrl ?? '/help'}
      creatorHomeHref={creatorHomeHref}
    />
  )
}
