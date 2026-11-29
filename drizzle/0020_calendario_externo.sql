-- Link privado para ver la agenda del consultorio en Google Calendar, iPhone u Outlook (solo lectura).
ALTER TABLE "clinics" ADD COLUMN "calendar_token" text;
--> statement-breakpoint
ALTER TABLE "clinics" ADD COLUMN "calendar_show_names" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "clinics" ADD CONSTRAINT "clinics_calendar_token_unique" UNIQUE("calendar_token");
