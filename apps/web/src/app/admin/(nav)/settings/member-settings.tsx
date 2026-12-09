'use client'

import { Button, Field, Input } from '@mde/ui'
import { useActionState } from 'react'
import { Notice } from '../_components/ui'
import { saveMemberSettingsAction, saveReferralSettingsAction, type MemberSettingsState } from './member-actions'

export function MemberSettingsForm({ price, min, fee }: { price: string; min: string; fee: string }) {
  const [state, action, pending] = useActionState<MemberSettingsState, FormData>(saveMemberSettingsAction, {})
  return (
    <form action={action} className="flex max-w-[860px] flex-col gap-4">
      {state.error ? <Notice kind="bad">{state.error}</Notice> : null}
      {state.ok && !pending ? <Notice kind="ok">{state.ok}</Notice> : null}
      <div className="grid grid-cols-3 items-start gap-3 max-md:grid-cols-1">
        <Field label="Price per month, in dollars" helper="Shown on the join page. Change the Whop plan to match.">
          {(p) => <Input id={p.id} name="price" defaultValue={price} inputMode="decimal" className="h-10" />}
        </Field>
        <Field label="Smallest campaign budget, in dollars" helper="What a member pays at least.">
          {(p) => <Input id={p.id} name="min" defaultValue={min} inputMode="decimal" className="h-10" />}
        </Field>
        <Field label="Company share, in percent" helper="Taken off the budget. Applies to new campaigns.">
          {(p) => <Input id={p.id} name="fee" defaultValue={fee} inputMode="decimal" className="h-10" />}
        </Field>
      </div>
      <div>
        <Button type="submit" size="sm" variant="secondary" loading={pending}>
          Save
        </Button>
      </div>
    </form>
  )
}

/** The referral share and window (owner, 2026-12-09). */
export function ReferralSettingsForm({ share, days }: { share: string; days: string }) {
  const [state, action, pending] = useActionState<MemberSettingsState, FormData>(saveReferralSettingsAction, {})
  return (
    <form action={action} className="flex max-w-[860px] flex-col gap-4">
      {state.error ? <Notice kind="bad">{state.error}</Notice> : null}
      {state.ok && !pending ? <Notice kind="ok">{state.ok}</Notice> : null}
      <div className="grid grid-cols-3 items-start gap-3 max-md:grid-cols-1">
        <Field label="Inviter's share, in percent" helper="Taken from the invitee's released earnings. 0 turns it off.">
          {(p) => <Input id={p.id} name="share" defaultValue={share} inputMode="decimal" className="h-10" />}
        </Field>
        <Field label="For how many days after joining" helper="Posts submitted after this earn the inviter nothing.">
          {(p) => <Input id={p.id} name="days" defaultValue={days} inputMode="numeric" className="h-10" />}
        </Field>
      </div>
      <div>
        <Button type="submit" size="sm" variant="secondary" loading={pending}>
          Save
        </Button>
      </div>
    </form>
  )
}
