-- Índices para crecer: citas de un paciente (mis citas, límite por celular) y consumo de IA por consultorio.
CREATE INDEX IF NOT EXISTS "appointments_patient_start_idx" ON "appointments" USING btree ("patient_id","starts_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assistant_events_clinic_kind_idx" ON "assistant_events" USING btree ("clinic_id","kind","created_at");
