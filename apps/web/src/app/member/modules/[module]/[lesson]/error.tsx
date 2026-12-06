'use client'

import { ModulesError } from '../../error-view'

export default function ModulesErrorBoundary({ reset }: { error: Error; reset: () => void }) {
  return <ModulesError reset={reset} what="this lesson" />
}
