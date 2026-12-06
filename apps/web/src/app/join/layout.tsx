import type { ReactNode } from 'react'
import { PublicLayout } from '@/components/public-page'

export default function JoinLayout({ children }: { children: ReactNode }) {
  return <PublicLayout>{children}</PublicLayout>
}
