import { notFound } from 'next/navigation'
import { ClassicBrandHome } from '../../brands/classic'

// The brand site from the mockups, kept so it can be put back (see app/brands/page.tsx) and so the visual
// tests keep comparing it with the locked screenshots. Never available in production unless DESIGN_STATES=1.
export const dynamic = 'force-dynamic'

export default function ClassicBrandStates() {
  if (process.env.NODE_ENV === 'production' && process.env.DESIGN_STATES !== '1') notFound()
  return <ClassicBrandHome creatorHomeHref="/" />
}
