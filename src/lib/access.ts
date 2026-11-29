import "server-only";
import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Clinic, Plan } from "@/db/schema";

/** La cuenta funciona solo si el administrador la activó y el pago no se ha vencido. */
export function isClinicActive(clinic: Pick<Clinic, "accessStatus" | "paidUntil">, now = new Date()) {
  return clinic.accessStatus === "activa" && !!clinic.paidUntil && clinic.paidUntil.getTime() > now.getTime();
}

export type AccessState = "activa" | "pendiente" | "suspendida" | "vencida";

export function accessState(clinic: Pick<Clinic, "accessStatus" | "paidUntil">, now = new Date()): AccessState {
  if (clinic.accessStatus === "suspendida") return "suspendida";
  if (clinic.accessStatus === "pendiente") return "pendiente";
  return isClinicActive(clinic, now) ? "activa" : "vencida";
}

/** Suma meses a una fecha (si cae en un día que no existe, pasa al último del mes). */
export function addMonths(date: Date, months: number) {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/** Nueva fecha de vencimiento: si todavía está pagada, se extiende desde su vencimiento; si no, desde hoy. */
export function extendFrom(paidUntil: Date | null, months: number, now = new Date()) {
  const base = paidUntil && paidUntil.getTime() > now.getTime() ? paidUntil : now;
  return addMonths(base, months);
}

// Sin letras ni números que se confundan al dictarlos (0/O, 1/I/L).
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateAccessCode() {
  const block = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `CITE-${block()}-${block()}`;
}

export function normalizeCode(raw: string) {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export type RedeemResult = { ok: true; paidUntil: Date; plan: Plan } | { ok: false; error: string };

/** Canjea un código para un consultorio. Lo usan el registro y la pantalla de activación. */
export async function redeemAccessCode(clinicId: string, rawCode: string, now = new Date()): Promise<RedeemResult> {
  const db = await getDb();
  const code = normalizeCode(rawCode);
  const [row] = await db.select().from(schema.accessCodes).where(eq(schema.accessCodes.code, code)).limit(1);
  if (!row || row.revoked) return { ok: false, error: "Ese código no existe. Revisa que esté bien escrito." };
  if (row.usedByClinicId) return { ok: false, error: "Ese código ya se usó." };
  if (row.expiresAt && row.expiresAt.getTime() < now.getTime()) return { ok: false, error: "Ese código ya venció. Pide uno nuevo." };

  const [clinic] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, clinicId)).limit(1);
  if (!clinic) return { ok: false, error: "Consultorio no encontrado." };
  const paidUntil = extendFrom(clinic.paidUntil, row.months, now);

  await db.transaction(async (tx) => {
    await tx.update(schema.accessCodes).set({ usedByClinicId: clinicId, usedAt: now }).where(eq(schema.accessCodes.id, row.id));
    await tx.update(schema.clinics).set({ accessStatus: "activa", plan: row.plan, paidUntil }).where(eq(schema.clinics.id, clinicId));
    await tx.insert(schema.accessEvents).values({
      clinicId,
      kind: "codigo",
      detail: `Código ${code}: plan ${row.plan}, ${row.months} ${row.months === 1 ? "mes" : "meses"}`,
    });
  });
  return { ok: true, paidUntil, plan: row.plan };
}
