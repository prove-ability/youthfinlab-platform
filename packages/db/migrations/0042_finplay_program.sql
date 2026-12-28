-- Existing classes and profiles retain their original course and balance.
ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "metaverse_program" jsonb;--> statement-breakpoint
ALTER TABLE "metaverse_profiles" ADD COLUMN IF NOT EXISTS "metaverse_program" jsonb;
