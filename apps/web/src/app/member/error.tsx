'use client'

import { Button, ErrorState } from '@mde/ui'
import { readThemeCookie, THEME_COOKIE } from '@/designed/themes'
import { MemberFrameView, themeFromDocument } from '@/member/frame-view'

export default function MemberError({ reset }: { error: Error; reset: () => void }) {
  return (
    <MemberFrameView theme={readThemeCookie(themeFromDocument(THEME_COOKIE))} active={null}>
      <ErrorState
        tone="app"
        title="This page did not load."
        body="Nothing was lost. Check your connection and try again."
        action={
          <Button tone="app" size="sm" onClick={reset}>
            Try again
          </Button>
        }
      />
    </MemberFrameView>
  )
}
