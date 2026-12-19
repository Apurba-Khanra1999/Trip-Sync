CREATE TABLE "trip_responsibility_assignees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"responsibility_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trip_responsibilities" DROP CONSTRAINT "trip_responsibilities_assigned_to_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "trip_responsibilities" ALTER COLUMN "assigned_to_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "trip_responsibilities" ADD COLUMN "assign_all_members" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "trip_responsibility_assignees" ADD CONSTRAINT "trip_responsibility_assignees_responsibility_id_trip_responsibilities_id_fk" FOREIGN KEY ("responsibility_id") REFERENCES "public"."trip_responsibilities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_responsibility_assignees" ADD CONSTRAINT "trip_responsibility_assignees_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "trip_resp_assignees_unique_idx" ON "trip_responsibility_assignees" USING btree ("responsibility_id","user_id");--> statement-breakpoint
CREATE INDEX "trip_resp_assignees_user_idx" ON "trip_responsibility_assignees" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "trip_responsibilities" ADD CONSTRAINT "trip_responsibilities_assigned_to_id_user_id_fk" FOREIGN KEY ("assigned_to_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;