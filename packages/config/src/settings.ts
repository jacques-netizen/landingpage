import { z } from 'zod'

// Settings keys and defaults from 03_SYSTEMS.md section 15 and the open decisions in docs/README.md.
// Money is whole cents, percentages are basis points.
export const settingsSchema = z.object({
  max_linked_accounts: z.number().int().positive(),
  max_post_age_hours: z.number().int().positive(),
  view_check_intervals: z.object({
    first_72h_hours: z.number().int().positive(),
    until_close_hours: z.number().int().positive(),
    keep_live_hours: z.number().int().positive(),
  }),
  deleted_post_grace_hours: z.number().int().positive(),
  review_window_days: z.number().int().nonnegative(),
  withdrawal_min_cents: z.number().int().nonnegative(),
  withdrawal_fee_bps: z.number().int().nonnegative(),
  withdrawal_fee_min_cents: z.number().int().nonnegative(),
  appeal_reply_business_days: z.number().int().positive(),
  strike_days: z.number().int().positive(),
  auto_approve_clean_creators: z.boolean(),
  fraud_thresholds: z.object({
    view_jump_median_multiple: z.number().int().positive(),
    view_jump_median_checks: z.number().int().positive(),
    view_jump_views_per_hour: z.number().int().positive(),
    view_jump_small_account_followers: z.number().int().positive(),
    engagement_floor_bps: z.number().int().nonnegative(),
    engagement_floor_after_views: z.number().int().nonnegative(),
    follower_drop_bps: z.number().int().positive(),
    velocity_new_account_posts_first_hour: z.number().int().positive(),
  }),
  bio_code_prefix: z.string().min(1),
  require_staff_2fa: z.boolean(),
  // Music data providers whose numbers may be shown on the client report (owner, 2026-11-12). Soundcharts'
  // terms (https://www.soundcharts.com/en/terms) forbid its data in a paid service to third parties without
  // written permission, so it stays false until that permission is in hand. Admin screens always show it.
  music_client_display_allowed: z.object({ soundcharts: z.boolean() }),
  // Members (owner, 2026-12-06). Price of the membership per month, the smallest budget a member can
  // launch a campaign with, and the share of a member's campaign budget the company keeps.
  member_price_cents: z.number().int().positive(),
  member_campaign_min_cents: z.number().int().positive(),
  member_campaign_fee_bps: z.number().int().min(0).max(10000),
  // Referrals (owner, 2026-12-09): the share of an invitee's released earnings that goes to their inviter,
  // for posts submitted within referral_days of joining. Taken from the invitee.
  referral_bps: z.number().int().min(0).max(5000),
  referral_days: z.number().int().min(0).max(3650),
})

export type Settings = z.infer<typeof settingsSchema>
export type SettingKey = keyof Settings

export const SETTINGS_DEFAULTS: Settings = {
  max_linked_accounts: 8,
  max_post_age_hours: 24,
  // Every hour while a campaign runs (client report brief, 2026-10-12; was 2 hours since the testing report).
  view_check_intervals: { first_72h_hours: 1, until_close_hours: 6, keep_live_hours: 24 },
  deleted_post_grace_hours: 48,
  review_window_days: 7,
  withdrawal_min_cents: 500,
  withdrawal_fee_bps: 0,
  withdrawal_fee_min_cents: 0,
  appeal_reply_business_days: 5,
  strike_days: 60,
  auto_approve_clean_creators: false,
  // 03_SYSTEMS.md section 6 names these rules but leaves the numbers to settings. Starting values are in DECISIONS.md.
  fraud_thresholds: {
    view_jump_median_multiple: 10,
    view_jump_median_checks: 5,
    view_jump_views_per_hour: 100000,
    view_jump_small_account_followers: 1000,
    engagement_floor_bps: 20,
    engagement_floor_after_views: 10000,
    follower_drop_bps: 5000,
    velocity_new_account_posts_first_hour: 5,
  },
  bio_code_prefix: 'MDE',
  require_staff_2fa: true,
  music_client_display_allowed: { soundcharts: false },
  // $50 a month and a $500 minimum are the owner's (2026-12-06). 20% is the figure the owner floated on
  // 2026-12-02 and has not confirmed; change it in Admin, Settings.
  member_price_cents: 5000,
  member_campaign_min_cents: 50000,
  member_campaign_fee_bps: 2000,
  // 5% is the example figure the owner picked (2026-12-09, "taken from the invitee", first 90 days).
  referral_bps: 500,
  referral_days: 90,
}
