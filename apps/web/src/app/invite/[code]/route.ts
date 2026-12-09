import { env } from '@mde/config'
import { NextResponse } from 'next/server'
import { limitVisitor } from '@/server/rate-limit'
import { cleanCode, REFERRAL_COOKIE, REFERRAL_COOKIE_DAYS } from '@/server/referrals'

// A creator's invite link (owner, 2026-12-09): remembers the code for 30 days and opens sign-up.
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const limited = await limitVisitor('invite', 60, 3600)
  if (limited) return limited
  const code = cleanCode((await params).code)
  const res = NextResponse.redirect(new URL('/sign-up', env().APP_URL), 303)
  if (code)
    res.cookies.set(REFERRAL_COOKIE, code, {
      httpOnly: true,
      sameSite: 'lax',
      secure: new URL(env().APP_URL).protocol === 'https:',
      path: '/',
      maxAge: REFERRAL_COOKIE_DAYS * 86_400,
    })
  return res
}
