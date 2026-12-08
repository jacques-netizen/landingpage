'use client'

import { Button, Input } from '@mde/ui'
import { useState, useTransition } from 'react'
import { Notice } from '../../_components/ui'
import { setMaxSpendAction, type MaxSpendResult } from './max-spend-actions'

// Max spend (owner, 2026-12-09): a stop below the campaign's budget, set by finance and admins.
// Not in the mockups; staff style, like the client report box.
export function MaxSpend({
  campaignId,
  maxSpend,
  budget,
  spent,
}: {
  campaignId: string
  /** The current max in dollars, empty when none is set. */
  maxSpend: string
  budget: string
  spent: string
}) {
  const [value, setValue] = useState(maxSpend)
  const [result, setResult] = useState<MaxSpendResult | null>(null)
  const [busy, start] = useTransition()
  const save = (v: string) => start(async () => setResult(await setMaxSpendAction(campaignId, v)))
  return (
    <section aria-label="Max spend" className="mt-4 rounded-[14px] border border-solid border-line bg-panel p-5">
      <h2 className="m-0 font-app text-[15px] font-semibold">Max spend</h2>
      <p className="mt-1 mb-0 max-w-[640px] text-[12px] text-muted">
        The most clippers can earn on this campaign in total. Leave it empty to let them earn the whole budget of{' '}
        {budget}. Earned so far: {spent}. When the max is reached the campaign stops paying, like a used-up budget.
      </p>
      <form
        className="mt-4 flex flex-wrap items-center gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          save(value)
        }}
      >
        <Input
          aria-label="Max spend in dollars"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="No max"
          inputMode="decimal"
          autoComplete="off"
          className="h-10 w-[160px] text-[13px]"
        />
        <Button type="submit" size="sm" loading={busy}>
          Save max spend
        </Button>
        {maxSpend ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setValue('')
              save('')
            }}
          >
            Remove max
          </Button>
        ) : null}
      </form>
      {result ? (
        <div className="mt-4">
          <Notice kind={result.ok ? 'ok' : 'bad'}>{result.ok ? result.message : result.error}</Notice>
        </div>
      ) : null}
    </section>
  )
}
