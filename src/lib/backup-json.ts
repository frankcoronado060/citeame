import "server-only";
import { gzipSync } from "node:zlib";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

/**
 * Respaldo completo y portátil (JSON comprimido) de todas las tablas. Sirve con Supabase,
 * donde no hay archivos de PGlite: se descarga desde /admin/respaldos o con `npm run respaldo:produccion`,
 * y se restaura con scripts/restaurar-produccion.mjs.
 * El orden respeta las relaciones entre tablas (primero las que otras necesitan).
 */
export const TABLE_ORDER = [
  "clinics",
  "users",
  "admins",
  "services",
  "working_hours",
  "faqs",
  "patients",
  "clinic_contacts",
  "appointments",
  "time_off",
  "slot_holds",
  "waitlist",
  "conversations",
  "messages",
  "login_attempts",
  "access_codes",
  "access_events",
  "assistant_events",
  "media_files",
  "procedures",
  "gallery_items",
  "payments",
  "push_subscriptions",
  "password_resets",
  "rate_events",
  "audit_events",
] as const;

/** Los bytes (fotos) se guardan como base64 para que quepan en JSON. */
function encodeValue(v: unknown) {
  if (v instanceof Uint8Array) return { $bytes: Buffer.from(v).toString("base64") };
  return v;
}

export async function exportDatabase() {
  const db = await getDb();
  const tables: Record<string, Record<string, unknown>[]> = {};
  for (const name of TABLE_ORDER) {
    const res = (await db.execute(sql.raw(`select * from "${name}"`))) as unknown as { rows?: Record<string, unknown>[] } | Record<string, unknown>[];
    const rows = Array.isArray(res) ? res : (res.rows ?? []);
    tables[name] = rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, encodeValue(v)])));
  }
  return { app: "citeame", formato: 1, creado: new Date().toISOString(), tablas: tables };
}

export async function exportDatabaseGzip() {
  const data = await exportDatabase();
  return gzipSync(Buffer.from(JSON.stringify(data)));
}
