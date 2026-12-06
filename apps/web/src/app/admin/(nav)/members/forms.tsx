'use client'

import { Button, Field, Input } from '@mde/ui'
import { useActionState, useState, useTransition } from 'react'
import { Notice } from '../_components/ui'
import { addMemberAction, removeMemberAction, type MemberAdminState } from './actions'

export function AddMemberForm() {
  const [state, action, pending] = useActionState<MemberAdminState, FormData>(addMemberAction, {})
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error ? <Notice kind="bad">{state.error}</Notice> : null}
      {state.ok ? <Notice kind="ok">{state.ok}</Notice> : null}
      <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-3 max-md:grid-cols-1">
        <Field label="Email of their account">
          {(p) => (
            <Input
              id={p.id}
              name="email"
              type="email"
              required
              maxLength={254}
              placeholder="name@example.com"
              autoComplete="off"
            />
          )}
        </Field>
        <Field label="Note (optional)">
          {(p) => <Input id={p.id} name="note" maxLength={500} placeholder="Why they were added" autoComplete="off" />}
        </Field>
        <Button type="submit" loading={pending}>
          Add member
        </Button>
      </div>
    </form>
  )
}

export function RemoveMember({ userId, email, fromWhop }: { userId: string; email: string; fromWhop: boolean }) {
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="quiet"
        size="sm"
        loading={pending}
        className="text-[13px]"
        onClick={() =>
          start(async () => {
            const warning = fromWhop
              ? `End the membership of ${email}? This ends their access here. It does not stop their billing in Whop, so cancel it in Whop too.`
              : `End the membership of ${email}?`
            if (!window.confirm(warning)) return
            const r = await removeMemberAction(userId)
            setError(r.error ?? null)
          })
        }
      >
        Remove
      </Button>
      {error ? <span className="text-[13px] text-bad">{error}</span> : null}
    </span>
  )
}
