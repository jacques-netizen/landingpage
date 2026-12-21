CREATE TABLE "partner_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner" text NOT NULL,
	"code" "citext" NOT NULL,
	"campaign_id" uuid,
	"created_by" uuid,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partner_links_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "campaign_members" ADD COLUMN "partner_link_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "partner_link_id" uuid;--> statement-breakpoint
ALTER TABLE "partner_links" ADD CONSTRAINT "partner_links_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_links" ADD CONSTRAINT "partner_links_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;