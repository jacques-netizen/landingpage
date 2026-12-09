'use client'

import { Button } from '@mde/ui'
import { useState, useTransition } from 'react'
import { deleteAppealAction, deleteSubmissionAction } from './delete-actions'

// Delete an appeal or a submission (owner's team list, 2026-12-09), with a second click to confirm.
export function DeleteButton({ kind, id }: { kind: 'appeal' | 'submission'; id: string }) {
  const [sure, setSure] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, start] = useTransition()
  const run = () =>
    start(async () => {
      const r = kind === 'appeal' ? await deleteAppealAction(id) : await deleteSubmissionAction(id)
      if (r?.error) setError(r.error)
    })
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {sure ? (
        <>
          <Button type="button" variant="destructive" loading={busy} onClick={run}>
            {kind === 'appeal' ? 'Confirm: delete appeal' : 'Confirm: delete post'}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setSure(false)} disabled={busy}>
            Keep it
          </Button>
        </>
      ) : (
        <Button type="button" variant="secondary" onClick={() => setSure(true)}>
          {kind === 'appeal' ? 'Delete appeal' : 'Delete post'}
        </Button>
      )}
      {error ? (
        <span role="alert" className="text-[12px] text-bad">
          {error}
        </span>
      ) : null}
    </span>
  )
}
