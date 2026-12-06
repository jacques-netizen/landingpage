'use client'

import { Button, Field, Input } from '@mde/ui'
import { useActionState } from 'react'
import { Notice } from '../_components/ui'
import { saveMemberSettingsAction, type MemberSettingsState } from './member-actions'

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
