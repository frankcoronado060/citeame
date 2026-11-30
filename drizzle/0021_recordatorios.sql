-- Recordatorio automático antes de cada cita: queda anotado cuándo se envió para no repetirlo.
ALTER TABLE "appointments" ADD COLUMN "reminder_sent_at" timestamp with time zone;
