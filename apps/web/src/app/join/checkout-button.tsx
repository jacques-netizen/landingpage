'use client'

import { Button } from '@mde/ui'
import { useActionState } from 'react'
import { startMembershipCheckout, type CheckoutState } from './actions'

export function CheckoutButton({ label }: { label: string }) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(startMembershipCheckout, {})
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <Button type="submit" arrow loading={pending}>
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
