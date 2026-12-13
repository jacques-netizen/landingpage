'use client'

import { Button, Field, Input, Select, Textarea } from '@mde/ui'
import { useActionState, useState } from 'react'
import { Notice } from '../../_components/ui'
import {
  banAction,
  moveAccountAction,
  notesAction,
  suspendAction,
  unlinkAccountAction,
  warnAction,
  type CreatorFormState,
} from './actions'

export function WarnForm({ id, reasons }: { id: string; reasons: { value: string; label: string }[] }) {
  const [state, action, pending] = useActionState<CreatorFormState, FormData>(warnAction.bind(null, id), {})
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error ? <Notice kind="bad">{state.error}</Notice> : null}
      {state.ok ? <Notice kind="ok">{state.ok}</Notice> : null}
      <Field label="Reason" helper="The creator sees its message.">
        {(p) => (
          <Select
            id={p.id}
            name="reasonCode"
            aria-describedby={p.describedBy}
            placeholder="Choose a reason"
            options={reasons}
          />
        )}
      </Field>
      <Field label="Note to the creator" helper="Optional.">
        {(p) => <Textarea id={p.id} name="note" aria-describedby={p.describedBy} rows={2} />}
      </Field>
      <div>
        <Button type="submit" variant="secondary" loading={pending}>
          Send warning
        </Button>
      </div>
    </form>
  )
}

export function SuspendForm({ id, suspended }: { id: string; suspended: boolean }) {
  const [state, action, pending] = useActionState<CreatorFormState, FormData>(suspendAction.bind(null, id), {})
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error ? <Notice kind="bad">{state.error}</Notice> : null}
      {state.ok ? <Notice kind="ok">{state.ok}</Notice> : null}
      <Field label="Reason" helper="Required. Kept in the audit log.">
        {(p) => <Textarea id={p.id} name="reason" aria-describedby={p.describedBy} rows={2} />}
      </Field>
      <div>
        {suspended ? (
          <Button type="submit" name="intent" value="restore" loading={pending}>
            Restore
          </Button>
        ) : (
          <Button type="submit" name="intent" value="suspend" variant="secondary" loading={pending}>
            Suspend
          </Button>
        )}
      </div>
    </form>
  )
}

export function NotesForm({ id, notes }: { id: string; notes: string | null }) {
  const [state, action, pending] = useActionState<CreatorFormState, FormData>(notesAction.bind(null, id), {})
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error ? <Notice kind="bad">{state.error}</Notice> : null}
      {state.ok ? <Notice kind="ok">{state.ok}</Notice> : null}
      <Field label="Staff notes" helper="Only staff see these.">
        {(p) => (
          <Textarea
            id={p.id}
            name="notes"
            aria-describedby={p.describedBy}
            rows={4}
            maxLength={4000}
            defaultValue={notes ?? ''}
          />
        )}
      </Field>
      <div>
        <Button type="submit" variant="secondary" size="sm" loading={pending}>
          Save notes
        </Button>
      </div>
    </form>
  )
}

/** Ban, at the top of the page (owner's team list, 2026-12-09). One click, then confirm; a reason is optional. */
export function BanButton({ id, banned }: { id: string; banned: boolean }) {
  const [state, action, pending] = useActionState<CreatorFormState, FormData>(banAction.bind(null, id), {})
  const [open, setOpen] = useState(false)
  return (
    <div className="mb-4 flex flex-col gap-3">
      {state.error ? <Notice kind="bad">{state.error}</Notice> : null}
      {state.ok ? <Notice kind="ok">{state.ok}</Notice> : null}
      {!open ? (
        <div>
          <Button type="button" size="sm" variant={banned ? 'secondary' : 'destructive'} onClick={() => setOpen(true)}>
            {banned ? 'Unban' : 'Ban'}
          </Button>
        </div>
      ) : (
        <form action={action} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="intent" value={banned ? 'unban' : 'ban'} />
          <Input
            name="reason"
            aria-label={banned ? 'Reason for unbanning (optional)' : 'Reason for the ban (optional)'}
            placeholder="Reason (optional)"
            maxLength={500}
            className="h-10 min-w-[260px] flex-1 text-[13px]"
          />
          <Button type="submit" size="sm" variant={banned ? 'primary' : 'destructive'} loading={pending}>
            {banned ? 'Confirm unban' : 'Confirm ban'}
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </form>
      )}
    </div>
  )
}

/** Unlink or move one linked account (Kymen, 2026-12-12). Staff style; not in the mockups. */
export function AccountControls({ id, accountId }: { id: string; accountId: string }) {
  const [u, unlink, unlinking] = useActionState<CreatorFormState, FormData>(
    unlinkAccountAction.bind(null, id, accountId),
    {},
  )
  const [m, move, moving] = useActionState<CreatorFormState, FormData>(moveAccountAction.bind(null, id, accountId), {})
  const [confirm, setConfirm] = useState(false)
  const state = m.error || m.ok ? m : u
  return (
    <div className="mt-2 flex flex-col gap-2">
      {state.error ? <Notice kind="bad">{state.error}</Notice> : null}
      {state.ok ? <Notice kind="ok">{state.ok}</Notice> : null}
      <div className="flex flex-wrap items-end gap-2">
        <form action={move} className="flex flex-wrap items-end gap-2">
          <Field label="Move to clipper" helper="Username or email.">
            {(p) => <Input id={p.id} name="to" aria-describedby={p.describedBy} placeholder="@username" />}
          </Field>
          <Button type="submit" variant="secondary" loading={moving}>
            Move
          </Button>
        </form>
        {confirm ? (
          <form action={unlink} className="flex items-end gap-2">
            <Button type="submit" variant="destructive" loading={unlinking}>
              Confirm unlink
            </Button>
            <Button type="button" variant="quiet" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
          </form>
        ) : (
          <Button type="button" variant="quiet" onClick={() => setConfirm(true)}>
            Unlink
          </Button>
        )}
      </div>
    </div>
  )
}
