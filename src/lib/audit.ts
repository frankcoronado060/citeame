import "server-only";
import { getDb, schema } from "@/db";
import type { AUDIT_ACTORS } from "@/db/schema";

export type AuditActor = { type: (typeof AUDIT_ACTORS)[number]; id?: string | null };

/** Módulo desde donde se hizo la acción. */
export type AuditModule = "panel" | "pagina" | "link_paciente" | "ceci" | "admin" | "wompi" | "cuenta" | "automatico";

export type AuditEntry = {
  clinicId: string | null;
  actor: AuditActor;
  action: string; // p. ej. "cita.crear", "cita.cancelar", "horario.cambiar"
  module: AuditModule;
  resource?: { type: string; id?: string | null };
  ok?: boolean;
  /** Solo datos no sensibles: fechas, estados, ids. Nunca contraseñas, tokens ni texto clínico. */
  detail?: Record<string, unknown>;
};

const FORBIDDEN_KEYS = /pass|clave|token|secret|code|codigo|body|texto|text|nota|notes|motivo/i;

/** Quita por seguridad cualquier campo que parezca sensible antes de guardarlo. */
export function sanitizeDetail(detail: Record<string, unknown> = {}) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(detail)) {
    if (FORBIDDEN_KEYS.test(k)) continue;
    out[k] = v instanceof Date ? v.toISOString() : v;
  }
  return out;
}

/**
 * Anota una acción en el registro de auditoría. Nunca rompe la acción principal:
 * si el registro falla, se informa en los logs del servidor.
 */
export async function audit(entry: AuditEntry) {
  try {
    const db = await getDb();
    await db.insert(schema.auditEvents).values({
      clinicId: entry.clinicId,
      actorType: entry.actor.type,
      actorId: entry.actor.id ?? "",
      action: entry.action,
      resourceType: entry.resource?.type ?? "",
      resourceId: entry.resource?.id ?? "",
      module: entry.module,
      ok: entry.ok ?? true,
      detail: sanitizeDetail(entry.detail),
    });
  } catch (err) {
    console.error("No se pudo escribir el registro de auditoría:", entry.action, err);
  }
}
