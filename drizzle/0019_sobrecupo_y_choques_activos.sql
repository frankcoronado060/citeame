-- La regla de choques solo cuenta citas activas (pendiente o confirmada): una cita
-- completada o a la que el paciente no llegó ya no ocupa el horario.
-- Sobrecupo: el doctor puede agendar a propósito sobre otra cita desde el panel; esas citas no cuentan.
ALTER TABLE "appointments" ADD COLUMN "sobrecupo" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "appointments_sin_choques";
--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_sin_choques" EXCLUDE USING gist ("clinic_id" WITH =, tstzrange("starts_at", "ends_at") WITH &&) WHERE ("status" IN ('pendiente', 'confirmada') AND NOT "sobrecupo");
