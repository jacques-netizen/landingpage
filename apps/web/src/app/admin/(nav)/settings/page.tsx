import { db, getSettings } from '@mde/db'
import { listReasonCodes } from '@mde/submissions'
import { EmptyState } from '@mde/ui'
import { requireStaff } from '@/server/guard'
import { AdminPage } from '../_components/ui'
import { bpsToPercent, priceLabel } from '@/member/progress'
import { MemberSettingsForm, ReferralSettingsForm } from './member-settings'
import { ReasonCodeRow } from './reason-code-row'

export const dynamic = 'force-dynamic'

// Settings (01_PRODUCT.md 8.4). Reason codes first (Phase 3); fees, minimums, review window, fraud
// thresholds, templates, terms versions and staff roles join in Phase 5. Admin only.
export default async function SettingsPage() {
  await requireStaff('admin', '/admin/settings')
  const [codes, s] = await Promise.all([listReasonCodes(db()), getSettings(db())])
  return (
    <AdminPage title="Settings" lead="Admin only. Every change is written to the audit log.">
      <section aria-labelledby="reason-codes">
        <h2 id="reason-codes" className="m-0 font-app text-[16px] font-semibold">
          Reason codes
        </h2>
        <p className="mt-1 mb-4 max-w-[640px] text-[13px] text-muted-2">
          The message is what a creator sees with a rejection or removal. The code itself never changes.
        </p>
        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
            <div className="grid grid-cols-[180px_200px_minmax(0,1fr)_auto] gap-3 border-0 border-b border-solid border-line pb-2 text-[13px] text-muted-2">
              <span>Code</span>
              <span>Label</span>
              <span>Creator message</span>
              <span className="w-[64px]" />
            </div>
            {codes.length === 0 ? (
              <EmptyState body="No reason codes yet. Run the database migrations to add the starting list." />
            ) : (
              codes.map((c) => (
                <ReasonCodeRow key={c.code} code={c.code} label={c.label} creatorMessage={c.creatorMessage} />
              ))
            )}
          </div>
        </div>
      </section>
      <section aria-labelledby="membership" className="mt-12">
        <h2 id="membership" className="m-0 font-app text-[16px] font-semibold">
          Membership
        </h2>
        <p className="mt-1 mb-4 max-w-[640px] text-[13px] text-muted-2">
          The monthly price, the smallest budget for a member's own campaign, and the share of it the company keeps.
        </p>
        <MemberSettingsForm
          price={priceLabel(s.member_price_cents).slice(1)}
          min={priceLabel(s.member_campaign_min_cents).slice(1)}
          fee={bpsToPercent(s.member_campaign_fee_bps)}
        />
      </section>
      <section aria-labelledby="referrals" className="mt-12">
        <h2 id="referrals" className="m-0 font-app text-[16px] font-semibold">
          Referrals
        </h2>
        <p className="mt-1 mb-4 max-w-[640px] text-[13px] text-muted-2">
          Each clipper has an invite link on their profile. For the days set here after someone joins with it, the
          inviter gets this share of what the new clipper earns, taken from the new clipper's released earnings.
        </p>
        <ReferralSettingsForm share={bpsToPercent(s.referral_bps)} days={String(s.referral_days)} />
      </section>
    </AdminPage>
  )
}
