CREATE TYPE "public"."notification_type" AS ENUM('REGISTRATION_CONFIRMED', 'REGISTRATION_CANCELLED_BY_USER', 'REGISTRATION_CANCELLED_BY_ADMIN', 'EVENT_CANCELLED');--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "notification_type" NOT NULL,
	"event_id" uuid NOT NULL,
	"event_title" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "notifications_user_created_idx" ON "notifications" USING btree ("user_id","created_at");