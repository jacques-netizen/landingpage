CREATE TABLE "memberships" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"source" text NOT NULL,
	"whop_membership_id" text,
	"current_period_end" timestamp with time zone,
	"granted_by" uuid,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "memberships_whop_membership_id_unique" UNIQUE("whop_membership_id"),
	CONSTRAINT "memberships_status_check" CHECK (status in ('active','past_due','cancelled')),
	CONSTRAINT "memberships_source_check" CHECK (source in ('staff','whop'))
);
--> statement-breakpoint
CREATE TABLE "lesson_progress" (
	"user_id" uuid NOT NULL,
	"lesson_key" text NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_progress_user_id_lesson_key_pk" PRIMARY KEY("user_id","lesson_key")
);
--> statement-breakpoint
CREATE TABLE "member_campaign_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"title" text NOT NULL,
	"brief" text DEFAULT '' NOT NULL,
	"content_url" text,
	"platforms" text[] DEFAULT '{}'::text[] NOT NULL,
	"budget_cents" bigint DEFAULT 0 NOT NULL,
	"fee_bps" integer DEFAULT 0 NOT NULL,
	"fee_cents" bigint DEFAULT 0 NOT NULL,
	"creator_budget_cents" bigint DEFAULT 0 NOT NULL,
	"rate_cents_per_1000" integer,
	"company" text,
	"phone" text,
	"goal" text,
	"whop_payment_id" text,
	"paid_at" timestamp with time zone,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"staff_note" text,
	"campaign_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_campaign_requests_whop_payment_id_unique" UNIQUE("whop_payment_id"),
	CONSTRAINT "member_campaign_requests_kind_check" CHECK (kind in ('self_serve','large')),
	CONSTRAINT "member_campaign_requests_status_check" CHECK (status in ('draft','awaiting_payment','paid','approved','rejected','live','refunded','submitted','contacted')),
	CONSTRAINT "member_campaign_requests_money_check" CHECK (budget_cents >= 0 and fee_cents >= 0 and creator_budget_cents >= 0 and fee_cents + creator_budget_cents = budget_cents)
);
--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_granted_by_users_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_campaign_requests" ADD CONSTRAINT "member_campaign_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_campaign_requests" ADD CONSTRAINT "member_campaign_requests_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_campaign_requests" ADD CONSTRAINT "member_campaign_requests_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "member_campaign_requests_user" ON "member_campaign_requests" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "member_campaign_requests_status" ON "member_campaign_requests" USING btree ("status","created_at");
