import { NextResponse } from 'next/server'
import { requireStaffApi } from '@/server/guard'
import { sendWhopTestEvent } from '@/server/whop-webhook'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Staff only: Whop sends the site's webhook a sample event, and this answers with what the site replied
// (2026-12-19, owner: "can we do a test?"). The result also shows in /api/health as the last delivery.
export async function POST() {
  const viewer = await requireStaffApi('admin')
  if (viewer instanceof Response) return viewer
  return NextResponse.json(await sendWhopTestEvent())
}
