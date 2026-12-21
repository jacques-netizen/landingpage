import { env } from '@mde/config'
import { NextResponse } from 'next/server'
import { activePartnerLink, PARTNER_COOKIE, PARTNER_COOKIE_DAYS } from '@/server/partner-links'
import { limitVisitor } from '@/server/rate-limit'
import { getViewer } from '@/server/viewer'

export const dynamic = 'force-dynamic'

// A partner's link (owner, 2026-12-21): remembers it for 30 days, then opens the campaign it is for, or
// sign-up (the campaigns for someone already signed in). An unknown or archived link just opens the app.
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const limited = await limitVisitor('partner-link', 120, 3600)
  if (limited) return limited
  const link = await activePartnerLink((await params).code)
  const viewer = await getViewer()
  const to = link?.campaignId ? `/campaigns/${link.campaignId}` : viewer ? '/campaigns' : '/sign-up'
  const res = NextResponse.redirect(new URL(to, env().APP_URL), 303)
  if (link)
    res.cookies.set(PARTNER_COOKIE, link.code, {
      httpOnly: true,
      sameSite: 'lax',
      secure: new URL(env().APP_URL).protocol === 'https:',
      path: '/',
      maxAge: PARTNER_COOKIE_DAYS * 86_400,
    })
  return res
}
