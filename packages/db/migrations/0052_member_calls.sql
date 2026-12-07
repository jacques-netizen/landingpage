CREATE TABLE "member_call_rsvps" (
	"call_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_call_rsvps_call_id_user_id_pk" PRIMARY KEY("call_id","user_id"),
	CONSTRAINT "member_call_rsvps_status_check" CHECK (status in ('going','not_going'))
);
--> statement-breakpoint
CREATE TABLE "member_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"duration_minutes" integer DEFAULT 60 NOT NULL,
	"join_url" text,
	"created_by" uuid,
	"cancelled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_calls_duration_check" CHECK (duration_minutes between 5 and 600)
);
--> statement-breakpoint
ALTER TABLE "member_call_rsvps" ADD CONSTRAINT "member_call_rsvps_call_id_member_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."member_calls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_call_rsvps" ADD CONSTRAINT "member_call_rsvps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_calls" ADD CONSTRAINT "member_calls_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "member_calls_starts" ON "member_calls" USING btree ("starts_at");