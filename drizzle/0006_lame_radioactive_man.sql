CREATE TABLE "trip_emergency_contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"created_by_id" text NOT NULL,
	"name" text NOT NULL,
	"category" text DEFAULT 'emergency' NOT NULL,
	"phone" text,
	"email" text,
	"address" text,
	"notes" text,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trip_responsibilities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"assigned_to_id" text NOT NULL,
	"assigned_by_id" text NOT NULL,
	"title" text NOT NULL,
	"category" text DEFAULT 'packing' NOT NULL,
	"notes" text,
	"due_date" timestamp with time zone,
	"is_completed" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trip_emergency_contacts" ADD CONSTRAINT "trip_emergency_contacts_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_emergency_contacts" ADD CONSTRAINT "trip_emergency_contacts_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_responsibilities" ADD CONSTRAINT "trip_responsibilities_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_responsibilities" ADD CONSTRAINT "trip_responsibilities_assigned_to_id_user_id_fk" FOREIGN KEY ("assigned_to_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_responsibilities" ADD CONSTRAINT "trip_responsibilities_assigned_by_id_user_id_fk" FOREIGN KEY ("assigned_by_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trip_emergency_contacts_trip_idx" ON "trip_emergency_contacts" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "trip_responsibilities_trip_assignee_idx" ON "trip_responsibilities" USING btree ("trip_id","assigned_to_id");