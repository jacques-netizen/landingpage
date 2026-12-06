'use client'

import { Button, ErrorState } from '@mde/ui'
import { AdminPage } from '../_components/ui'

export default function MembersError({ reset }: { error: Error; reset: () => void }) {
  return (
    <AdminPage title="Members">
      <ErrorState
        title="Members did not load."
        body="Nothing was changed. Try again."
        action={
          <Button size="sm" onClick={reset}>
            Try again
          </Button>
        }
      />
    </AdminPage>
  )
}
