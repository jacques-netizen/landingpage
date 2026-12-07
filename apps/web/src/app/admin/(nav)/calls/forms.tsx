'use client'

import { Button, Field, Input, Select, Textarea } from '@mde/ui'
import { useActionState, useState, useTransition } from 'react'
import { CALL_ZONES, DEFAULT_CALL_ZONE } from '@/member/calls/time'
import { Notice } from '../_components/ui'
import { cancelCallAction, createCallAction, editCallAction, type CallFormState } from './actions'

const ZONE_OPTIONS = CALL_ZONES.map(([value, label]) => ({ value, label }))

export type CallDefaults = {
  title: string
  description: string
  date: string
  time: string
  zone: string
  duration: string
  joinUrl: string
}

export const NEW_CALL: CallDefaults = {
  title: '',
  description: '',
  date: '',
  time: '20:00',
  zone: DEFAULT_CALL_ZONE,
  duration: '60',
  joinUrl: '',
}

function CallFields({ state, defaults }: { state: CallFormState; defaults: CallDefaults }) {
  const f = state.fields ?? {}
  const v = (k: keyof CallDefaults) => state.values?.[k] ?? defaults[k]
  return (
    <>
      <Field label="Title" error={f.title}>
        {(p) => (
          <Input
            id={p.id}
            aria-describedby={p.describedBy}
            invalid={p.invalid}
            name="title"
            defaultValue={v('title')}
            maxLength={120}
            required
            placeholder="Group coaching call"
            autoComplete="off"
          />
        )}
      </Field>
      <div className="grid grid-cols-3 gap-3 max-md:grid-cols-1">
        <Field label="Date" error={f.date}>
          {(p) => (
            <Input
              id={p.id}
              aria-describedby={p.describedBy}
              invalid={p.invalid}
              name="date"
              type="date"
              defaultValue={v('date')}
              required
            />
          )}
        </Field>
        <Field label="Time" error={f.time}>
          {(p) => (
            <Input
              id={p.id}
              aria-describedby={p.describedBy}
              invalid={p.invalid}
              name="time"
              type="time"
              defaultValue={v('time')}
              required
            />
          )}
        </Field>
        <Field label="Time zone" error={f.zone}>
          {(p) => (
            <Select
              id={p.id}
              aria-describedby={p.describedBy}
              invalid={p.invalid}
              name="zone"
              defaultValue={v('zone')}
              options={ZONE_OPTIONS}
            />
          )}
        </Field>
      </div>
      <div className="grid grid-cols-[180px_1fr] gap-3 max-md:grid-cols-1">
        <Field label="Length in minutes" error={f.duration}>
          {(p) => (
            <Input
              id={p.id}
              aria-describedby={p.describedBy}
              invalid={p.invalid}
              name="duration"
              type="number"
              inputMode="numeric"
              min={5}
              max={600}
              step={5}
              defaultValue={v('duration')}
              required
            />
          )}
        </Field>
        <Field
          label="Join link (optional)"
          helper="Members who say they are joining see it. Must start with https://"
          error={f.joinUrl}
        >
          {(p) => (
            <Input
              id={p.id}
              aria-describedby={p.describedBy}
              invalid={p.invalid}
              name="joinUrl"
              type="url"
              inputMode="url"
              defaultValue={v('joinUrl')}
              maxLength={500}
              placeholder="https://"
              autoComplete="off"
            />
          )}
        </Field>
      </div>
      <Field label="Description (optional)" helper="What the call covers. Members see it." error={f.description}>
        {(p) => (
          <Textarea
            id={p.id}
            aria-describedby={p.describedBy}
            invalid={p.invalid}
            name="description"
            defaultValue={v('description')}
            maxLength={2000}
            rows={4}
          />
        )}
      </Field>
    </>
  )
}

export function AddCallForm() {
  const [state, action, pending] = useActionState<CallFormState, FormData>(createCallAction, {})
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? <Notice kind="bad">{state.error}</Notice> : null}
      {state.ok ? <Notice kind="ok">{state.ok}</Notice> : null}
      <CallFields key={state.done ?? 0} state={state} defaults={NEW_CALL} />
      <div>
        <Button type="submit" loading={pending}>
          Add call
        </Button>
      </div>
    </form>
  )
}

export function EditCallForm({ id, defaults }: { id: string; defaults: CallDefaults }) {
  const [state, action, pending] = useActionState<CallFormState, FormData>(editCallAction, {})
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? <Notice kind="bad">{state.error}</Notice> : null}
      {state.ok ? <Notice kind="ok">{state.ok}</Notice> : null}
      <input type="hidden" name="id" value={id} />
      <CallFields state={state} defaults={defaults} />
      <div>
        <Button type="submit" loading={pending}>
          Save changes
        </Button>
      </div>
    </form>
  )
}

export function CancelCall({ id, title }: { id: string; title: string }) {
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({})
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        loading={pending}
        onClick={() =>
          start(async () => {
            if (!window.confirm(`Cancel "${title}"? Members will see it as cancelled. This cannot be undone.`)) return
            setMsg(await cancelCallAction(id))
          })
        }
      >
        Cancel call
      </Button>
      {msg.error ? <span className="text-[13px] text-bad">{msg.error}</span> : null}
      {msg.ok ? <span className="text-[13px] text-ok-ink">{msg.ok}</span> : null}
    </span>
  )
}
