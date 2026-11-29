-- Última barrera contra dos citas a la misma hora en un consultorio (si dos personas
-- reservan el mismo espacio al mismo segundo). Solo cuentan las citas activas (pendiente o confirmada).
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_sin_choques" EXCLUDE USING gist ("clinic_id" WITH =, tstzrange("starts_at", "ends_at") WITH &&) WHERE ("status" IN ('pendiente', 'confirmada'));
