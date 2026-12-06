import { z } from 'zod'

const optional = z
  .string()
  .trim()
  .min(1)
  .optional()
  .or(z.literal('').transform(() => undefined))

// Only DATABASE_URL, REDIS_URL and AUTH_SECRET are required. Everything else is optional so the
// app starts in development with the mock provider and the mock payout adapter (04_BUILD_PLAN.md section 3).
export const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  AUTH_SECRET: z.string().min(16),
  AUTH_GOOGLE_ID: optional,
  AUTH_GOOGLE_SECRET: optional,
  AUTH_DISCORD_ID: optional,
  AUTH_DISCORD_SECRET: optional,
  TOKEN_ENCRYPTION_KEY: optional,
  STORAGE_ENDPOINT: optional,
  STORAGE_BUCKET: optional,
  STORAGE_ACCESS_KEY_ID: optional,
  STORAGE_SECRET_ACCESS_KEY: optional,
  STORAGE_REGION: optional,
  EMAIL_API_KEY: optional,
  EMAIL_FROM: optional,
  STRIPE_SECRET_KEY: optional,
  STRIPE_WEBHOOK_SECRET: optional,
  PAYPAL_CLIENT_ID: optional,
  PAYPAL_CLIENT_SECRET: optional,
  YOUTUBE_API_KEY: optional,
  META_APP_ID: optional,
  META_APP_SECRET: optional,
  TIKTOK_CLIENT_KEY: optional,
  TIKTOK_CLIENT_SECRET: optional,
  DATA_PROVIDER_API_KEY: optional,
  // Music impact tracking (owner, 2026-11-12): which music data provider feeds streams and Shazams.
  // none (the default) leaves only the sound counts from Scrape Creators and the numbers staff type in.
  MUSIC_DATA_PROVIDER: z.enum(['soundcharts', 'none']).default('none'),
  // Soundcharts API credentials (https://developers.soundcharts.com/api/getting-started), sent as the
  // x-app-id and x-api-key headers. Both are needed; either missing means no Soundcharts calls.
  SOUNDCHARTS_APP_ID: optional,
  SOUNDCHARTS_API_KEY: optional,
  // Whop payouts (owner, 2026-11-24): clippers get a Whop payout account and withdrawals are paid as
  // Whop transfers from the company's Whop balance. All four unset: Whop is not offered.
  // WHOP_API_KEY is the company's Account API key; WHOP_COMPANY_ID its biz_ id; WHOP_API_URL is
  // https://api.whop.com/api/v1 (live) or https://sandbox-api.whop.com/api/v1 (test, no real money);
  // WHOP_WEBHOOK_SECRET the ws_ secret Whop shows once when the webhook is created.
  WHOP_API_KEY: optional,
  WHOP_COMPANY_ID: optional,
  WHOP_API_URL: z.string().url().default('https://api.whop.com/api/v1'),
  WHOP_WEBHOOK_SECRET: optional,
  // Members (owner, 2026-12-06): the Whop plan (plan_...) of the $50 a month membership. With it and
  // the WHOP_ values above, /join sells the membership through Whop checkout and members can pay a
  // campaign budget by card. Unset: staff add members by hand and card payment is not offered.
  WHOP_MEMBER_PLAN_ID: optional,
  SENTRY_DSN: optional,
  // Claude writes and edits the campaign reports (owner brief, 2026-10-26).
  ANTHROPIC_API_KEY: optional,
  BRAND_NAME: z.string().default('BRAND_NAME'),
  LEGAL_ENTITY: z.string().default('LEGAL_ENTITY'),
  // The company's postal address, printed in every email's footer (2026-11-09: the US CAN-SPAM Act asks
  // for one in commercial email, such as new campaign alerts). One line; empty prints none.
  BUSINESS_ADDRESS: optional,
  CONTACT_EMAIL: z.string().default('CONTACT_EMAIL'),
  SUPPORT_DISCORD_URL: optional,
  APP_URL: z.string().url().default('http://localhost:3000'),
  // Comma-separated emails that become admin when they sign in. How the owner gets in on a fresh deploy.
  ADMIN_EMAIL: optional,
  // The one person who gives final approval to every payout (owner, 2026-12-02: "the final approval sits
  // with me personally and literally only me"). Unset: the first address in ADMIN_EMAIL.
  PAYOUT_APPROVER_EMAIL: optional,
  // The brand site's domain (maisondelites.com); the app runs on APP_URL's domain. Unset: no routing.
  BRAND_HOST: optional,
})

export type Env = z.infer<typeof envSchema>

let cached: Env | undefined

export function env(): Env {
  if (!cached) {
    const parsed = envSchema.safeParse(process.env)
    if (!parsed.success) {
      const keys = parsed.error.issues.map((i) => i.path.join('.')).join(', ')
      throw new Error(`Invalid environment variables: ${keys}`)
    }
    cached = parsed.data
  }
  return cached
}

export function brand() {
  const e = env()
  return {
    name: e.BRAND_NAME,
    legalEntity: e.LEGAL_ENTITY,
    businessAddress: e.BUSINESS_ADDRESS ?? null,
    contactEmail: e.CONTACT_EMAIL,
    // The Maison d'Élites Discord (owner, 2026-12-01: support goes to Discord, not email). SUPPORT_DISCORD_URL overrides it.
    supportDiscordUrl: e.SUPPORT_DISCORD_URL ?? 'https://discord.gg/zqCtfqgrcw',
  }
}
