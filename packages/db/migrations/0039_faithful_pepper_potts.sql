CREATE TYPE "public"."metaverse_grade_track" AS ENUM('elementary', 'middle', 'high');--> statement-breakpoint
CREATE TYPE "public"."metaverse_ledger_type" AS ENUM('quiz_reward', 'deposit', 'withdraw', 'interest', 'buy_want', 'buy_asset', 'impulse_buy', 'unexpected_expense', 'insurance_saved');--> statement-breakpoint
CREATE TYPE "public"."metaverse_quiz_category" AS ENUM('allowance', 'saving', 'spending', 'credit', 'investing');--> statement-breakpoint
CREATE TYPE "public"."metaverse_quiz_type" AS ENUM('ox', 'short');--> statement-breakpoint
ALTER TYPE "public"."program_type" ADD VALUE 'metaverse';--> statement-breakpoint
CREATE TABLE "metaverse_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"item_id" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"purchased_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "metaverse_ledger_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"entry_type" "metaverse_ledger_type" NOT NULL,
	"amount" integer NOT NULL,
	"balance_after" integer NOT NULL,
	"description" text NOT NULL,
	"virtual_day" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "metaverse_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"guest_id" uuid NOT NULL,
	"class_id" uuid NOT NULL,
	"grade_track" "metaverse_grade_track" DEFAULT 'elementary' NOT NULL,
	"cash" integer DEFAULT 2000 NOT NULL,
	"savings" integer DEFAULT 0 NOT NULL,
	"principal_deposited" integer DEFAULT 0 NOT NULL,
	"savings_goal_amount" integer DEFAULT 5000 NOT NULL,
	"savings_goal_label" text DEFAULT '목표 아이템 모으기' NOT NULL,
	"virtual_day" integer DEFAULT 1 NOT NULL,
	"quizzes_since_day" integer DEFAULT 0 NOT NULL,
	"streak" integer DEFAULT 0 NOT NULL,
	"impulse_buy_count" integer DEFAULT 0 NOT NULL,
	"resisted_impulse_count" integer DEFAULT 0 NOT NULL,
	"avatar_color" text DEFAULT '#3b82f6' NOT NULL,
	"equipped_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"room_layout_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pending_flash_sale_json" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "metaverse_profiles_guest_id_unique" UNIQUE("guest_id")
);
--> statement-breakpoint
CREATE TABLE "metaverse_quiz_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"quiz_id" uuid NOT NULL,
	"submitted_answer" text NOT NULL,
	"is_correct" boolean NOT NULL,
	"reward_earned" integer DEFAULT 0 NOT NULL,
	"used_hint" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "metaverse_quizzes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid,
	"created_by" uuid,
	"slug" text,
	"grade_track" "metaverse_grade_track" NOT NULL,
	"quiz_type" "metaverse_quiz_type" NOT NULL,
	"category" "metaverse_quiz_category" DEFAULT 'allowance' NOT NULL,
	"prompt" text NOT NULL,
	"accepted_answers_json" jsonb NOT NULL,
	"hint_text" text DEFAULT '' NOT NULL,
	"explanation" text NOT NULL,
	"reward_amount" integer DEFAULT 1000 NOT NULL,
	"is_custom" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "metaverse_quizzes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "metaverse_items" ADD CONSTRAINT "metaverse_items_profile_id_metaverse_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."metaverse_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "metaverse_ledger_entries" ADD CONSTRAINT "metaverse_ledger_entries_profile_id_metaverse_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."metaverse_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "metaverse_profiles" ADD CONSTRAINT "metaverse_profiles_guest_id_guests_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "metaverse_profiles" ADD CONSTRAINT "metaverse_profiles_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "metaverse_quiz_attempts" ADD CONSTRAINT "metaverse_quiz_attempts_profile_id_metaverse_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."metaverse_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "metaverse_quiz_attempts" ADD CONSTRAINT "metaverse_quiz_attempts_quiz_id_metaverse_quizzes_id_fk" FOREIGN KEY ("quiz_id") REFERENCES "public"."metaverse_quizzes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "metaverse_quizzes" ADD CONSTRAINT "metaverse_quizzes_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "metaverse_item_profile_item" ON "metaverse_items" USING btree ("profile_id","item_id");