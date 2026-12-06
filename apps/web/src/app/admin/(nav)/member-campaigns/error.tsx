'use client'

import { Button, ErrorState } from '@mde/ui'
import { AdminPage } from '../_components/ui'

export default function MemberCampaignsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <AdminPage title="Member campaigns">
      <ErrorState
        title="Member campaigns did not load."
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
