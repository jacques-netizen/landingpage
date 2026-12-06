import { EmptyState, Skeleton } from '@mde/ui'
import { MemberFrame } from '@/member/frame'
import { PrimaryLink } from './ui'

// Loading and not-found states shared by the three module screens (server components).

export function ModulesLoading({ kind }: { kind: 'list' | 'module' | 'lesson' }) {
  return (
    <MemberFrame active="modules">
      <div
        role="status"
        aria-label={kind === 'lesson' ? 'Loading the lesson' : 'Loading the modules'}
        className="px-2 pt-2 pb-6 max-sm:px-1"
      >
        <Skeleton tone="app" className="mb-5 h-4 w-[140px]" />
        <Skeleton tone="app" className="mb-4 h-14 w-[min(420px,90%)]" />
        <Skeleton tone="app" className="mb-10 h-5 w-[min(560px,95%)]" />
        {kind === 'lesson' ? (
          <div className="flex max-w-[68ch] flex-col gap-3">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} tone="app" className={`h-4 ${i % 3 === 2 ? 'w-[70%]' : 'w-full'}`} />
            ))}
            <Skeleton tone="app" className="mt-6 h-40 w-full rounded-[20px]" />
          </div>
        ) : (
          <div className="flex flex-col gap-[10px]">
            {Array.from({ length: kind === 'list' ? 5 : 6 }, (_, i) => (
              <Skeleton key={i} tone="app" className="h-20" />
            ))}
          </div>
        )}
      </div>
    </MemberFrame>
  )
}

export function ModulesNotFound({ what }: { what: 'module' | 'lesson' }) {
  return (
    <MemberFrame active="modules">
      <section className="rounded-[24px] border border-solid border-[var(--t-glass-line)] bg-[var(--t-glass-bg)] font-app">
        <EmptyState
          tone="app"
          title={what === 'module' ? 'That module does not exist.' : 'That lesson does not exist.'}
          body="The link may be old or mistyped. Every module and lesson is listed on the modules page."
          action={<PrimaryLink href="/member/modules">See all modules</PrimaryLink>}
        />
      </section>
    </MemberFrame>
  )
}
