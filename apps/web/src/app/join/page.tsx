import type { Metadata } from 'next'
import { brand } from '@mde/config'
import { db, getSettings } from '@mde/db'
import { redirect } from 'next/navigation'
import { PageHeading } from '@/components/public-page'
import { moduleOutline } from '@/member/home-data'
import { memberNext, priceLabel } from '@/member/progress'
import { getMembership, membershipIsActive } from '@/server/member'
import { membershipCheckoutEnabled } from '@/server/member-billing'
import { getViewer } from '@/server/viewer'
import { CheckoutButton } from './checkout-button'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: "Join the membership | Maison d'Élites",
  description: 'Written modules, your own campaigns and a door to coaching, for one monthly price.',
}

const DONE_FOR_YOU_FROM_CENTS = 500_000 // done-for-you campaigns start at $5,000 (owner, 2026-12-06)

const pill =
  'inline-flex h-12 items-center gap-3 rounded-pill bg-ink px-6 text-[15px] font-medium text-white no-underline hover:-translate-y-px hover:text-white'
const quiet = 'text-ink underline underline-offset-4'

// The membership's sales page (owner, 2026-12-06), in the public pages' paper style. Signed out: create
// an account and come back here. Signed in without a membership: Whop checkout when it is set up,
// otherwise ask the team. Members go straight to the member area.
export default async function JoinPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  const back = memberNext(next)
  const viewer = await getViewer()
  const membership = viewer ? await getMembership(viewer.id) : null
  if (viewer && membershipIsActive(membership)) redirect(back)

  const [settings, modules] = [await getSettings(db()), moduleOutline()]
  const price = priceLabel(settings.member_price_cents)
  const min = priceLabel(settings.member_campaign_min_cents)
  const { contactEmail } = brand()
  const here = back === '/member' ? '/join' : `/join?next=${encodeURIComponent(back)}`

  const gets = [
    {
      title: 'Written modules',
      body: 'Step by step lessons with templates, checklists and worksheets you can use the same day.',
      list: modules.map((m) => m.title),
    },
    {
      title: 'Your own campaigns',
      body: `Launch a campaign on this platform from a ${min} budget. Creators post your content on their own accounts and are paid for the views they bring. You see the fee before you pay. Done-for-you campaigns start at ${priceLabel(DONE_FOR_YOU_FROM_CENTS)}, and you apply from the same page.`,
      list: [],
    },
    {
      title: 'Coaching when you want it',
      body: 'Group coaching and one to one coaching are extras you can add. Talk to the team when you are ready.',
      list: [],
    },
  ]

  return (
    <>
      <PageHeading
        title="Grow with a plan"
        italic="you can follow."
        lead="A membership for founders, brands, coaches and creators. Learn the method, then put it to work with your own campaigns."
      />

      <section aria-labelledby="price" className="max-w-[760px] border-0 border-t border-solid border-line pt-8">
        <h2 id="price" className="sr-only">
          Price
        </h2>
        <p className="m-0 font-serif text-[64px] leading-none tracking-[-0.02em] tabular-nums max-sm:text-[48px]">
          {price} <span className="font-sans text-[18px] tracking-normal text-muted">a month</span>
        </p>
        <p className="mt-3 mb-8 text-[15px] text-muted">Cancel any time.</p>
        {!viewer ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <a href={`/sign-up?next=${encodeURIComponent(here)}`} className={pill}>
              Create an account to join <span aria-hidden>→</span>
            </a>
            <p className="m-0 text-[15px] text-muted">
              Already have an account?{' '}
              <a href={`/sign-in?next=${encodeURIComponent(here)}`} className={quiet}>
                Sign in
              </a>
            </p>
          </div>
        ) : membershipCheckoutEnabled() ? (
          <div className="flex flex-col gap-4">
            {membership?.status === 'cancelled' ? (
              <p className="m-0 text-[15px]">Your membership has ended. You can join again here.</p>
            ) : null}
            <CheckoutButton label={`Join for ${price} a month`} />
            <p className="m-0 text-[13px] text-muted">
              Signed in as {viewer.email}. You pay on Whop, our payment partner.
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-4">
            {membership?.status === 'cancelled' ? <p className="m-0 text-[15px]">Your membership has ended.</p> : null}
            <p className="m-0 max-w-[560px] text-[15px] leading-[1.6]">
              To join, email the team from the address you use here, <strong>{viewer.email}</strong>, and they will add
              you.
            </p>
            <a href={`mailto:${contactEmail}?subject=${encodeURIComponent('Membership')}`} className={pill}>
              Email the team <span aria-hidden>→</span>
            </a>
          </div>
        )}
      </section>

      <section aria-labelledby="gets" className="mt-24">
        <h2 id="gets" className="m-0 font-serif text-[40px] leading-[1.05] font-normal max-sm:text-[32px]">
          What members get
        </h2>
        <div className="mt-8 grid max-w-[1100px] grid-cols-3 gap-8 max-md:grid-cols-1">
          {gets.map((g) => (
            <div key={g.title} className="border-0 border-t border-solid border-line pt-6">
              <h3 className="m-0 font-serif text-[28px] leading-[1.1] font-normal">{g.title}</h3>
              <p className="mt-3 mb-0 text-[15px] leading-[1.6] text-muted">{g.body}</p>
              {g.list.length ? (
                <ul className="mt-5 mb-0 list-none p-0">
                  {g.list.map((t) => (
                    <li key={t} className="border-0 border-t border-solid border-line py-[10px] text-[15px]">
                      {t}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <p className="mt-24 mb-0 text-[15px] text-muted">
        Questions? Email <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
      </p>
    </>
  )
}
