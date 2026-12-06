import { Skeleton } from '@mde/ui'
import { MemberFrame } from '@/member/frame'

export default function MemberLoading() {
  return (
    <MemberFrame active={null}>
      <div role="status" aria-label="Loading" className="px-4 pt-6 max-sm:px-2">
        <Skeleton tone="app" className="h-14 w-[min(520px,100%)]" />
        <Skeleton tone="app" className="mt-4 h-14 w-[min(420px,90%)]" />
        <Skeleton tone="app" className="mt-14 h-8 w-[260px]" />
        <Skeleton tone="app" className="mt-6 h-20 w-full max-w-[820px]" />
        <Skeleton tone="app" className="mt-10 h-20 w-full max-w-[820px]" />
        <Skeleton tone="app" className="mt-3 h-20 w-full max-w-[820px]" />
      </div>
    </MemberFrame>
  )
}
