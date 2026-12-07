CREATE TABLE "member_answers" (
	"user_id" uuid NOT NULL,
	"block_key" text NOT NULL,
	"field" text NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_answers_user_id_block_key_field_pk" PRIMARY KEY("user_id","block_key","field"),
	CONSTRAINT "member_answers_value_length" CHECK (char_length(value) <= 4000)
);
--> statement-breakpoint
ALTER TABLE "member_answers" ADD CONSTRAINT "member_answers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
