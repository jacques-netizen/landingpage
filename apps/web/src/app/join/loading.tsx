import { Skeleton } from '@mde/ui'

export default function JoinLoading() {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton className="h-16 w-[min(640px,100%)]" />
      <Skeleton className="mt-3 h-16 w-[min(480px,90%)]" />
      <Skeleton className="mt-14 h-20 w-[min(320px,80%)]" />
      <Skeleton className="mt-8 h-12 w-[260px]" />
    </div>
  )
}
