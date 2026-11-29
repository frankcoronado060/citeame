-- Registro de auditoría: quién hizo qué, sobre qué recurso, desde dónde y si funcionó.
-- Sin llave foránea a propósito: el registro sobrevive aunque se borre el recurso.
-- No guarda contraseñas, tokens ni datos clínicos (solo ids y cambios de fecha/estado).
CREATE TABLE "audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clinic_id" uuid,
	"actor_type" text NOT NULL,
	"actor_id" text DEFAULT '' NOT NULL,
	"action" text NOT NULL,
	"resource_type" text DEFAULT '' NOT NULL,
	"resource_id" text DEFAULT '' NOT NULL,
	"module" text NOT NULL,
	"ok" boolean DEFAULT true NOT NULL,
	"detail" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "audit_events_clinic_idx" ON "audit_events" USING btree ("clinic_id","created_at");
--> statement-breakpoint
CREATE INDEX "audit_events_resource_idx" ON "audit_events" USING btree ("resource_type","resource_id");
--> statement-breakpoint
ALTER TABLE "audit_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
-- Solo se agregan filas: nadie (ni la app) puede cambiar ni borrar el registro.
CREATE FUNCTION audit_events_solo_agregar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'El registro de auditoría no se puede modificar ni borrar';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER audit_events_sin_cambios BEFORE UPDATE OR DELETE ON "audit_events" FOR EACH ROW EXECUTE FUNCTION audit_events_solo_agregar();
--> statement-breakpoint
CREATE TRIGGER audit_events_sin_vaciar BEFORE TRUNCATE ON "audit_events" FOR EACH STATEMENT EXECUTE FUNCTION audit_events_solo_agregar();
