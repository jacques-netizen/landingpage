import type { Metadata } from 'next'
import { db, getSettings } from '@mde/db'
import { dollarsLabel, percentLabel } from '@/member/campaign-requests'
import { MemberFrame } from '@/member/frame'
import { requireMember } from '@/server/member'
import { NewCampaignForm } from '../forms'
import { BackLink, Headline, Page } from '../ui'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: "Set up a campaign | Maison d'Élites",
  robots: { index: false, follow: false },
}

// A member sets up their own campaign (owner, 2026-12-06). The fee and minimum come from settings; the
// split shown is worked out by the same function the server saves with.
export default async function NewMemberCampaignPage() {
  await requireMember('/member/campaigns/new')
  const s = await getSettings(db())
  return (
    <MemberFrame active="campaigns">
      <Page>
        <BackLink href="/member/campaigns">Campaigns</BackLink>
        <Headline
          title="Set up a campaign"
          em={`from ${dollarsLabel(s.member_campaign_min_cents)}.`}
          lead={`You pay the budget. The platform fee of ${percentLabel(s.member_campaign_fee_bps)} comes off it and the rest is paid to clippers for the views their posts get. The team checks every campaign before it goes live.`}
        />
        <div className="mt-12">
          <NewCampaignForm minCents={s.member_campaign_min_cents} feeBps={s.member_campaign_fee_bps} />
        </div>
      </Page>
    </MemberFrame>
  )
}
