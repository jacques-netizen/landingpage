'use client'

import { Button } from '@mde/ui'
import { useState } from 'react'
import { panel } from '@/components/app-ui'

// Invite clippers (owner, 2026-12-09): the creator's invite link and what it has earned them. Not in the
// mockups; the profile page's own panel style.
export function ReferralPanel(p: {
  link: string
  invited: number
  earned: string
  sharePercent: string
  days: number
  invitedBy: string | null
  inWindowUntil: string | null
}) {
  const [copied, setCopied] = useState(false)
  return (
    <section aria-label="Invite clippers" className={`${panel} mt-4 p-6`}>
      <h2 className="m-0 text-[20px] font-bold">Invite clippers</h2>
      <p className="mt-2 mb-0 max-w-[620px] text-[14px] leading-[1.6] text-[var(--t-muted)]">
        Share your link. For {p.days} days after someone joins with it, you get {p.sharePercent}% of what they earn,
        taken from their share when their earnings are released.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <code className="rounded-[12px] border border-solid border-[var(--t-hair)] px-3 py-2 text-[13px] break-all">
          {p.link}
        </code>
        <Button
          tone="app"
          size="sm"
          onClick={() => {
            void navigator.clipboard?.writeText(p.link)
            setCopied(true)
          }}
        >
          {copied ? 'Copied' : 'Copy link'}
        </Button>
      </div>
      <dl className="mt-5 mb-0 flex flex-wrap gap-8 text-[14px]">
        <div>
          <dt className="text-[var(--t-muted)]">Joined with your link</dt>
          <dd className="m-0 mt-1 text-[20px] font-bold tabular-nums">{p.invited}</dd>
        </div>
        <div>
          <dt className="text-[var(--t-muted)]">Earned from invites</dt>
          <dd className="m-0 mt-1 text-[20px] font-bold tabular-nums">{p.earned}</dd>
        </div>
      </dl>
      {p.invitedBy ? (
        <p className="mt-5 mb-0 text-[13px] text-[var(--t-muted)]">
          You joined with {p.invitedBy}&apos;s link.{' '}
          {p.inWindowUntil
            ? `Until ${p.inWindowUntil}, ${p.sharePercent}% of your released earnings go to them.`
            : null}
        </p>
      ) : null}
    </section>
  )
}
