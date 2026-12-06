'use client'

import { Button, Field, Input, Textarea } from '@mde/ui'
import { useActionState } from 'react'
import { Notice } from '../_components/ui'
import { reviewAction, type ReviewState } from './actions'

type Kind = 'approve' | 'reject' | 'refunded' | 'paid' | 'contacted'

const COPY: Record<Kind, { title: string; button: string; noteLabel?: string; noteHelper?: string }> = {
  approve: {
    title: 'Approve',
    button: 'Approve and create the draft campaign',
    noteLabel: 'Note to the member',
    noteHelper: 'The member sees this note.',
  },
  reject: {
    title: 'Reject',
    button: 'Reject',
    noteLabel: 'Reason, for the member',
    noteHelper: 'The member sees this note. A paid budget is not refunded automatically: refund it in Whop.',
  },
  refunded: {
    title: 'Mark refunded',
    button: 'Mark refunded',
    noteLabel: 'Refund reference',
    noteHelper: 'The Whop refund or bank reference. Record it only once the refund is done.',
  },
  paid: { title: 'Mark paid by hand', button: 'Mark paid' },
  contacted: {
    title: 'Mark contacted',
    button: 'Mark contacted',
    noteLabel: 'What was agreed',
    noteHelper: 'The member sees this note.',
  },
}

export function ReviewForm({ id, kind, defaultRate }: { id: string; kind: Kind; defaultRate?: string }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(reviewAction, {})
  const c = COPY[kind]
  return (
    <form action={action} className="flex flex-col gap-4">
      <h3 className="m-0 font-app text-[15px] font-semibold">{c.title}</h3>
      {state.error ? <Notice kind="bad">{state.error}</Notice> : null}
      {state.ok ? <Notice kind="ok">{state.ok}</Notice> : null}
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      {kind === 'approve' ? (
        <Field label="Rate per 1,000 views, in dollars" helper="Confirm or change the member's preferred rate.">
          {(p) => (
            <Input id={p.id} name="rate" required inputMode="decimal" defaultValue={defaultRate} placeholder="1.00" />
          )}
        </Field>
      ) : null}
      {kind === 'paid' ? (
        <Field label="Payment reference" helper="The invoice or bank reference. Required.">
          {(p) => <Input id={p.id} name="reference" required maxLength={200} autoComplete="off" />}
        </Field>
      ) : null}
      {c.noteLabel ? (
        <Field label={c.noteLabel} helper={c.noteHelper}>
          {(p) => <Textarea id={p.id} name="note" required maxLength={1000} rows={3} />}
        </Field>
      ) : null}
      <div>
        <Button type="submit" variant={kind === 'reject' ? 'destructive' : 'primary'} loading={pending}>
          {c.button}
        </Button>
      </div>
    </form>
  )
}
