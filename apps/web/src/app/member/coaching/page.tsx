import type { Metadata } from 'next'
import { MemberFrame } from '@/member/frame'
import { requireMember } from '@/server/member'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: "Coaching | Maison d'Élites", robots: { index: false, follow: false } }

const BOOK_URL = 'https://book.maisondelites.com'

const OPTIONS = [
  {
    title: 'Group coaching',
    body: 'A weekly group call, templates to work from, and feedback on your content.',
  },
  {
    title: 'One to one coaching',
    body: 'Work with a coach on your own plan and your own content. Places are limited.',
  },
] as const

// Coaching, shown as an upgrade (owner, 2026-12-06): it is not part of the membership. No prices here;
// the team talks it through on a call.
export default async function CoachingPage() {
  await requireMember('/member/coaching')
  return (
    <MemberFrame active="coaching">
      <div className="px-4 pt-6 pb-10 max-sm:px-2 max-sm:pt-4">
        <header className="max-w-[720px]">
          <h1 className="m-0 font-serif text-[56px] leading-[1] font-normal tracking-[-0.02em] max-sm:text-[38px]">
            Coaching
            <br />
            <em>when you want more help.</em>
          </h1>
          <p className="mt-5 mb-0 max-w-[560px] text-[15px] leading-[1.6] text-[var(--t-muted)]">
            Coaching is not part of the membership. You can add it at any time. Talk to the team to find out which
            option fits you.
          </p>
          <p className="mt-3 mb-0 max-w-[560px] text-[15px] leading-[1.6] text-[var(--t-muted)]">
            Group calls are on the{' '}
            <a href="/member/calls" className="font-semibold text-[var(--t-text)] underline-offset-4 hover:underline">
              Calls page
            </a>
            .
          </p>
        </header>

        <ul className="mt-14 mb-0 max-w-[820px] list-none p-0">
          {OPTIONS.map((o) => (
            <li key={o.title} className="border-0 border-t border-solid border-[var(--t-hair)] py-6 last:border-b">
              <h2 className="m-0 font-serif text-[30px] leading-[1.1] font-normal max-sm:text-[26px]">{o.title}</h2>
              <p className="mt-2 mb-0 max-w-[560px] text-[15px] leading-[1.6] text-[var(--t-muted)]">{o.body}</p>
            </li>
          ))}
        </ul>

        <a
          href={BOOK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-10 inline-flex h-12 items-center gap-2 rounded-[14px] bg-gold-soft px-[26px] text-[14px] font-bold text-ink no-underline hover:text-ink"
        >
          Talk to the team <span aria-hidden>→</span>
        </a>
      </div>
    </MemberFrame>
  )
}
