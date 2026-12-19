CREATE TABLE "trip_travel_essentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"emergency_contacts_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"important_addresses_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_by_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trip_travel_essentials_trip_id_unique" UNIQUE("trip_id")
);
--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "is_pinned" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "pinned_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "pinned_by_id" text;--> statement-breakpoint
ALTER TABLE "trip_travel_essentials" ADD CONSTRAINT "trip_travel_essentials_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_travel_essentials" ADD CONSTRAINT "trip_travel_essentials_updated_by_id_user_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_pinned_by_id_user_id_fk" FOREIGN KEY ("pinned_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;