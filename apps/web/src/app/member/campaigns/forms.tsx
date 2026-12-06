'use client'

import { parseDollarsToCents } from '@mde/money/dollars'
import { Button, Field, Input, Textarea } from '@mde/ui'
import { useActionState, useState } from 'react'
import { dollarsLabel, PLATFORM_KEYS, PLATFORM_LABELS, splitLine } from '@/member/campaign-requests'
import {
  applyLargeAction,
  createCampaignAction,
  manageBillingAction,
  payCampaignAction,
  type FormState,
} from './actions'
import { Banner } from './ui'

export function NewCampaignForm({ minCents, feeBps }: { minCents: number; feeBps: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createCampaignAction, {})
  const [budget, setBudget] = useState('')
  const f = state.fields ?? {}
  const v = (k: string) => {
    const x = state.values?.[k]
    return typeof x === 'string' ? x : ''
  }
  const picked = new Set(Array.isArray(state.values?.platforms) ? state.values.platforms : [])
  const parsed = budget.trim() ? parseDollarsToCents(budget) : null
  const line = parsed?.ok ? splitLine(parsed.cents, feeBps, minCents) : null
  return (
    <form action={action} className="flex max-w-[640px] flex-col gap-7" noValidate>
      {state.error ? <Banner kind="bad">{state.error}</Banner> : null}
      <Field tone="app" label="Title" error={f.title}>
        {(p) => (
          <Input
            tone="app"
            id={p.id}
            aria-describedby={p.describedBy}
            invalid={p.invalid}
            name="title"
            defaultValue={v('title')}
            maxLength={120}
            required
            placeholder="Spring launch clips"
          />
        )}
      </Field>
      <Field
        tone="app"
        label="What the campaign is for"
        helper="Tell clippers what to post about, what to show and what to avoid."
        error={f.brief}
      >
        {(p) => (
          <Textarea
            tone="app"
            id={p.id}
            aria-describedby={p.describedBy}
            invalid={p.invalid}
            name="brief"
            defaultValue={v('brief')}
            maxLength={4000}
            rows={6}
            required
          />
        )}
      </Field>
      <Field
        tone="app"
        label="Link to the source content"
        helper="Where clippers find the content to cut, like a shared folder or a channel."
        error={f.contentUrl}
      >
        {(p) => (
          <Input
            tone="app"
            id={p.id}
            aria-describedby={p.describedBy}
            invalid={p.invalid}
            name="contentUrl"
            defaultValue={v('contentUrl')}
            type="url"
            inputMode="url"
            maxLength={500}
            required
            placeholder="https://"
          />
        )}
      </Field>
      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="mb-2 p-0 text-[13px] font-medium">Platforms</legend>
        <div className="flex flex-wrap gap-2">
          {PLATFORM_KEYS.map((k) => (
            <label
              key={k}
              className="flex h-10 cursor-pointer items-center gap-2 rounded-pill border border-solid border-[var(--t-glass-line)] bg-[var(--t-glass-bg)] px-4 text-[13px] font-semibold has-[:checked]:border-[var(--t-accent-ink)] has-[:checked]:text-[var(--t-accent-ink)]"
            >
              <input
                type="checkbox"
                name="platforms"
                value={k}
                defaultChecked={picked.has(k)}
                className="m-0 accent-[#D8C58F]"
              />
              {PLATFORM_LABELS[k]}
            </label>
          ))}
        </div>
        {f.platforms ? (
          <p role="alert" className="m-0 text-[13px] text-bad">
            {f.platforms}
          </p>
        ) : null}
      </fieldset>
      <Field
        tone="app"
        label="Budget in dollars"
        helper={`The smallest budget is ${dollarsLabel(minCents)}.`}
        error={f.budgetCents}
      >
        {(p) => (
          <Input
            tone="app"
            id={p.id}
            aria-describedby={p.describedBy}
            invalid={p.invalid}
            name="budget"
            inputMode="decimal"
            required
            placeholder={dollarsLabel(minCents).slice(1)}
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
          />
        )}
      </Field>
      <p aria-live="polite" className="m-0 -mt-3">
        {line ? (
          <span className="font-serif text-[22px] leading-[1.3]">{line}</span>
        ) : (
          <span className="text-[13px] text-[var(--t-muted)]">
            The split shows here once you enter a budget of {dollarsLabel(minCents)} or more.
          </span>
        )}
      </p>
      <Field
        tone="app"
        label="Preferred rate per 1,000 views (optional)"
        helper="The team confirms the rate before the campaign goes live."
        error={f.rateCentsPer1000}
      >
        {(p) => (
          <Input
            tone="app"
            id={p.id}
            aria-describedby={p.describedBy}
            invalid={p.invalid}
            name="rate"
            defaultValue={v('rate')}
            inputMode="decimal"
            placeholder="1.00"
          />
        )}
      </Field>
      <div>
        <Button tone="app" type="submit" arrow loading={pending}>
          Save and continue
        </Button>
      </div>
    </form>
  )
}

export function LargeForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(applyLargeAction, {})
  const f = state.fields ?? {}
  const v = (k: string) => {
    const x = state.values?.[k]
    return typeof x === 'string' ? x : ''
  }
  const text = (name: string, label: string, opts: { helper?: string; max: number; placeholder?: string }) => (
    <Field tone="app" label={label} helper={opts.helper} error={f[name]}>
      {(p) => (
        <Input
          tone="app"
          id={p.id}
          aria-describedby={p.describedBy}
          invalid={p.invalid}
          name={name}
          defaultValue={v(name)}
          maxLength={opts.max}
          placeholder={opts.placeholder}
        />
      )}
    </Field>
  )
  return (
    <form action={action} className="flex max-w-[640px] flex-col gap-7" noValidate>
      {state.error ? <Banner kind="bad">{state.error}</Banner> : null}
      {text('company', 'Company or brand', { max: 200 })}
      <Field tone="app" label="What you want the campaign to do" error={f.goal}>
        {(p) => (
          <Textarea
            tone="app"
            id={p.id}
            aria-describedby={p.describedBy}
            invalid={p.invalid}
            name="goal"
            defaultValue={v('goal')}
            maxLength={2000}
            rows={5}
          />
        )}
      </Field>
      {text('budgetRange', 'Budget range', { max: 200, placeholder: '$5,000 to $10,000' })}
      {text('contact', 'Phone or another way to reach you', { max: 200 })}
      <Field tone="app" label="Link (optional)" helper="Your website or a page about you." error={f.link}>
        {(p) => (
          <Input
            tone="app"
            id={p.id}
            aria-describedby={p.describedBy}
            invalid={p.invalid}
            name="link"
            defaultValue={v('link')}
            type="url"
            inputMode="url"
            maxLength={500}
            placeholder="https://"
          />
        )}
      </Field>
      <div>
        <Button tone="app" type="submit" arrow loading={pending}>
          Send application
        </Button>
      </div>
    </form>
  )
}

export function PayButton({ id, label }: { id: string; label: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(payCampaignAction, {})
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <input type="hidden" name="id" value={id} />
      <Button tone="app" type="submit" arrow loading={pending}>
        {label}
      </Button>
      {state.error ? (
        <p role="alert" className="m-0 text-[14px] text-bad">
          {state.error}
        </p>
      ) : null}
    </form>
  )
}

export function ManageBillingButton() {
  const [state, action, pending] = useActionState<FormState, FormData>(manageBillingAction, {})
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <Button tone="app" variant="quiet" type="submit" loading={pending} className="text-[14px] font-semibold">
        Manage billing
      </Button>
      {state.error ? (
        <p role="alert" className="m-0 text-[13px] text-bad">
          {state.error}
        </p>
      ) : null}
    </form>
  )
}
