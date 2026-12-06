'use client'

import { Button, ErrorState } from '@mde/ui'

export default function JoinError({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorState
      title="This page did not load."
      body="Nothing was charged. Try again in a moment."
      action={<Button onClick={reset}>Try again</Button>}
    />
  )
}
