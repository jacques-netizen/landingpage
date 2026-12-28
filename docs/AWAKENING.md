# Awakening copy

This branch (`claude/awakening-platform`) is a full copy of the clipping platform, renamed to Awakening.
Its database starts empty: no clippers, campaigns or money come from Maison d'Élites.

## Placeholders to replace when Awakening sends their brand

| What | Where |
| --- | --- |
| Logo (text wordmark for now) | `apps/web/public/designed/logo-nav-clear.png` (960 x 100, transparent) |
| Client logo wall ("CLIENT" for now) | `apps/web/public/designed/logos/` |
| Case studies, testimonial video, Book a call link | Admin, Brand site (stored in settings, no code needed) |
| Home and brand page wording | Admin, Brand site, or `apps/web/src/designed/*.content.ts` |
| Company name and state in the legal pages | `[Company name]` and `[state]` in migration `0058`; add a new version in Admin, Legal. The governing law still says New Mexico: their lawyer must check it before launch. |
| Web addresses (`awakening.example` for now) | Search the code for `awakening.example` |
| Coaching booking link | `apps/web/src/app/member/coaching/page.tsx` |

## Accounts that must be Awakening's own

Set these as environment variables on their hosting (names in `packages/config/src/env.ts`):

- Domain: `APP_URL`, `BRAND_HOST`
- Company details: `BRAND_NAME`, `LEGAL_ENTITY`, `BUSINESS_ADDRESS`, `CONTACT_EMAIL`, `SUPPORT_DISCORD_URL`
- Owner: `ADMIN_EMAIL`, `PAYOUT_APPROVER_EMAIL`
- Hosting: Postgres (`DATABASE_URL`), Redis (`REDIS_URL`), `AUTH_SECRET`, `TOKEN_ENCRYPTION_KEY`, file storage (`STORAGE_*`)
- Email sender: `EMAIL_API_KEY`, `EMAIL_FROM`
- Payouts and billing: `WHOP_API_KEY`, `WHOP_COMPANY_ID`, `WHOP_MEMBER_PLAN_ID`
- Google sign-in and YouTube: `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `YOUTUBE_API_KEY`
- View tracking: `DATA_PROVIDER_API_KEY` (ScrapeCreators)

## Moving it to Awakening's own repository

Push this branch as the `main` branch of their repository:
`git push <their-repo-url> claude/awakening-platform:main`
