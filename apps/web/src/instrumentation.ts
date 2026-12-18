// Runs once when the server starts. It keeps the Whop webhook working and settles Whop payouts that
// were sent, every hour (whop-webhook.ts). Off unless Whop is set up and the site is served over https.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  if (!process.env.WHOP_API_KEY || !process.env.APP_URL?.startsWith('https://')) return
  const { ensureWhopWebhook, settleSentWhopWithdrawals } = await import('./server/whop-webhook')
  const run = async () => {
    await ensureWhopWebhook()
    await settleSentWhopWithdrawals().catch(() => undefined)
  }
  // A short wait so the server is answering before Whop is asked to send it anything.
  setTimeout(() => void run(), 30_000).unref()
  setInterval(() => void run(), 60 * 60_000).unref()
}
