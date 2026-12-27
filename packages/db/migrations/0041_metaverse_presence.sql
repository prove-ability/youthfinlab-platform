ALTER TABLE "metaverse_profiles" ADD COLUMN IF NOT EXISTS "pos_x" integer DEFAULT 480 NOT NULL;--> statement-breakpoint
ALTER TABLE "metaverse_profiles" ADD COLUMN IF NOT EXISTS "pos_y" integer DEFAULT 320 NOT NULL;--> statement-breakpoint
ALTER TABLE "metaverse_profiles" ADD COLUMN IF NOT EXISTS "last_emote" text;--> statement-breakpoint
ALTER TABLE "metaverse_profiles" ADD COLUMN IF NOT EXISTS "last_emote_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "metaverse_profiles" ADD COLUMN IF NOT EXISTS "last_seen_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "metaverse_profiles_class_seen_idx" ON "metaverse_profiles" USING btree ("class_id","last_seen_at");
