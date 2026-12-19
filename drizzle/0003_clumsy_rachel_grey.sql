CREATE TABLE "trip_poll_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poll_id" uuid NOT NULL,
	"label" text NOT NULL,
	"details" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trip_poll_votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poll_id" uuid NOT NULL,
	"option_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trip_polls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"created_by_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"category" text DEFAULT 'destinations' NOT NULL,
	"allow_multiple" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"closes_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trip_poll_options" ADD CONSTRAINT "trip_poll_options_poll_id_trip_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."trip_polls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_poll_votes" ADD CONSTRAINT "trip_poll_votes_poll_id_trip_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."trip_polls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_poll_votes" ADD CONSTRAINT "trip_poll_votes_option_id_trip_poll_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."trip_poll_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_poll_votes" ADD CONSTRAINT "trip_poll_votes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_polls" ADD CONSTRAINT "trip_polls_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_polls" ADD CONSTRAINT "trip_polls_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trip_poll_options_poll_idx" ON "trip_poll_options" USING btree ("poll_id");--> statement-breakpoint
CREATE UNIQUE INDEX "trip_poll_votes_poll_opt_user_uidx" ON "trip_poll_votes" USING btree ("poll_id","option_id","user_id");--> statement-breakpoint
CREATE INDEX "trip_poll_votes_poll_idx" ON "trip_poll_votes" USING btree ("poll_id");--> statement-breakpoint
CREATE INDEX "trip_polls_trip_status_idx" ON "trip_polls" USING btree ("trip_id","status");