'use client'

import { useSyncExternalStore } from 'react'

// The reader's own time zone, from the browser. The server, and the browser while it takes over the page,
// use Brussels (where the calls are planned), so the first render matches and there is no hydration error.
export const SERVER_ZONE = 'Europe/Brussels'

const subscribe = () => () => {}
function browserZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || SERVER_ZONE
  } catch {
    return SERVER_ZONE
  }
}

export function useReaderZone(): string {
  return useSyncExternalStore(subscribe, browserZone, () => SERVER_ZONE)
}
