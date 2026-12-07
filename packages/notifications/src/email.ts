// Sending email (03_SYSTEMS.md section 9). Shared by the web app (sign-in links, enquiries) and the
// worker (notification emails).
import { brand, env } from '@mde/config'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export type Email = {
  to: string
  subject: string
  text: string
  html: string
  /** Page where the reader changes their email preferences, linked in the footer. */
  preferencesUrl?: string
  /** One-click unsubscribe endpoint for mail clients (RFC 8058), which POST to it. */
  unsubscribeUrl?: string
}
export type SendEmail = (email: Email) => Promise<void>

/** The email provider refused to send (2026-12-07: sign-in crashed when it did; now the page says why). */
export class EmailSendError extends Error {
  constructor(
    readonly status: number,
    readonly reason: string,
  ) {
    super(`Email provider returned ${status}${reason ? `: ${reason}` : ''}`)
  }
}

// Without EMAIL_API_KEY, development writes emails to this file instead of sending them, and so
// does a production build run with EMAIL_DEV_OUTBOX=1 (CI end to end tests only). The tests read
// magic links from it. A real production deploy without a key fails loudly instead.
export const DEV_OUTBOX = path.join(os.tmpdir(), 'mde-dev-outbox.jsonl')

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

// Every email has a plain text version and the legal entity (and postal address, when set) in the footer, and notification emails
// a one-click link to change preferences. Subjects never contain money amounts or reasons.
export function withFooter(email: Email): Email {
  const { legalEntity, businessAddress } = brand()
  const who = businessAddress ? `${legalEntity}, ${businessAddress}` : legalEntity
  const prefsText = email.preferencesUrl ? `\nChange or stop these emails: ${email.preferencesUrl}` : ''
  const prefsHtml = email.preferencesUrl
    ? `<p style="font:13px Archivo,Arial,sans-serif;color:#6E675C"><a href="${escapeHtml(email.preferencesUrl)}" style="color:#6E675C">Change or stop these emails</a></p>`
    : ''
  return {
    ...email,
    text: `${email.text}\n\n--\n${who}${prefsText}`,
    html: `${email.html}<hr style="border:0;border-top:1px solid #E0D6C6;margin:32px 0 16px"><p style="font:13px Archivo,Arial,sans-serif;color:#6E675C">${escapeHtml(who)}</p>${prefsHtml}`,
  }
}

let lastFailure: { reason: string; at: number } | null = null

/** The provider's reason for the last refused email in the past minute, for pages whose library hides it. */
export function recentEmailFailure() {
  return lastFailure && Date.now() - lastFailure.at < 60_000 ? lastFailure.reason : null
}

export const sendEmail: SendEmail = async (input) => {
  const e = env()
  const email = withFooter(input)
  if (!e.EMAIL_API_KEY) {
    if (process.env.NODE_ENV === 'production' && process.env.EMAIL_DEV_OUTBOX !== '1')
      throw new Error('EMAIL_API_KEY is not set')
    fs.appendFileSync(DEV_OUTBOX, JSON.stringify({ ...email, at: new Date().toISOString() }) + '\n')
    console.log(
      JSON.stringify({ level: 'info', msg: 'dev email written to outbox', to: email.to, subject: email.subject }),
    )
    return
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${e.EMAIL_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: e.EMAIL_FROM,
      to: email.to,
      subject: email.subject,
      text: email.text,
      html: email.html,
      ...(email.unsubscribeUrl
        ? {
            headers: {
              'List-Unsubscribe': `<${email.unsubscribeUrl}>`,
              'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            },
          }
        : {}),
    }),
  })
  if (!res.ok) {
    // The provider's own reason (for example a daily sending limit), for the logs and the sign-in page.
    let reason = ''
    try {
      const j = (await res.json()) as { message?: string; name?: string }
      reason = j.message ?? j.name ?? ''
    } catch {
      // Not JSON: the status is enough.
    }
    console.error(JSON.stringify({ level: 'error', msg: 'email send failed', status: res.status, reason }))
    lastFailure = { reason: reason || `error ${res.status}`, at: Date.now() }
    throw new EmailSendError(res.status, reason)
  }
}
