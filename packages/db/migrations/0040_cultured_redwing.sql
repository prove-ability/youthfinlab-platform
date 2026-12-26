CREATE INDEX "metaverse_ledger_profile_created_idx" ON "metaverse_ledger_entries" USING btree ("profile_id","created_at");--> statement-breakpoint
CREATE INDEX "metaverse_ledger_profile_type_idx" ON "metaverse_ledger_entries" USING btree ("profile_id","entry_type");--> statement-breakpoint
CREATE INDEX "metaverse_profiles_class_updated_idx" ON "metaverse_profiles" USING btree ("class_id","updated_at");--> statement-breakpoint
CREATE INDEX "metaverse_attempts_profile_quiz_correct_idx" ON "metaverse_quiz_attempts" USING btree ("profile_id","quiz_id","is_correct");--> statement-breakpoint
CREATE INDEX "metaverse_attempts_profile_created_idx" ON "metaverse_quiz_attempts" USING btree ("profile_id","created_at");--> statement-breakpoint
CREATE INDEX "metaverse_quizzes_lookup_idx" ON "metaverse_quizzes" USING btree ("grade_track","quiz_type","is_active");--> statement-breakpoint
CREATE INDEX "metaverse_quizzes_class_idx" ON "metaverse_quizzes" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "metaverse_quizzes_creator_idx" ON "metaverse_quizzes" USING btree ("created_by");