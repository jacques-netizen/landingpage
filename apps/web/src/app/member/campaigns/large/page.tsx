import type { Metadata } from 'next'
import { MemberFrame } from '@/member/frame'
import { requireMember } from '@/server/member'
import { LargeForm } from '../forms'
import { BackLink, Headline, Page } from '../ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: "Done-for-you campaigns | Maison d'Élites",
  robots: { index: false, follow: false },
}

// Done-for-you campaigns (owner, 2026-12-06): from $5,000, run by the team. Members apply here and the
// team gets in touch. No payment on this page.
export default async function LargeCampaignPage() {
  await requireMember('/member/campaigns/large')
  return (
    <MemberFrame active="campaigns">
      <Page>
        <BackLink href="/member/campaigns">Campaigns</BackLink>
        <Headline
          title="Done for you"
          em="the team runs it."
          lead="Done-for-you campaigns start at $5,000. The team sets up and runs the campaign for you. Tell us about it and we will get in touch."
        />
        <div className="mt-12">
          <LargeForm />
        </div>
      </Page>
    </MemberFrame>
  )
}
