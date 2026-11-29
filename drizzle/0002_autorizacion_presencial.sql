ALTER TABLE "patients" ADD COLUMN "data_consent_by_user_id" uuid;--> statement-breakpoint
ALTER TABLE "patients" ADD COLUMN "data_consent_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "patients" ADD CONSTRAINT "patients_data_consent_by_user_id_users_id_fk" FOREIGN KEY ("data_consent_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;