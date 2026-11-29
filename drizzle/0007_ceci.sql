ALTER TABLE "clinics" ALTER COLUMN "assistant_name" SET DEFAULT 'Ceci';
--> statement-breakpoint
UPDATE "clinics" SET "assistant_name" = 'Ceci' WHERE "assistant_name" = 'Sofía';
