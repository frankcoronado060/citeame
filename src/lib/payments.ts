import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Payment, PaymentStatus, Plan } from "@/db/schema";
import { extendFrom } from "./access";
import { sendActivatedEmail } from "./account-emails";
import { PLAN_INFO, SELLABLE_PLANS } from "./plans";
import type { WompiTransaction } from "./wompi";

/** Cuántos meses puede pagar de una vez. */
export const PAYABLE_MONTHS = [1, 3, 6, 12] as const;

export function paymentAmount(plan: Plan, months: number) {
  return PLAN_INFO[plan].priceCop * months;
}

/** Crea un pago pendiente con una referencia única para Wompi. */
export async function createPayment(clinicId: string, plan: Plan, months: number) {
  if (!SELLABLE_PLANS.includes(plan)) throw new Error("Plan no disponible");
  if (!(PAYABLE_MONTHS as readonly number[]).includes(months)) throw new Error("Meses no válidos");
  const db = await getDb();
  const reference = `CITE-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;
  const [payment] = await db
    .insert(schema.payments)
    .values({ clinicId, reference, plan, months, amountCop: paymentAmount(plan, months) })
    .returning();
  return payment;
}

const STATUS_MAP: Record<WompiTransaction["status"], PaymentStatus> = {
  PENDING: "pendiente",
  APPROVED: "aprobado",
  DECLINED: "rechazado",
  VOIDED: "anulado",
  ERROR: "error",
};

export type ApplyResult =
  | { ok: true; payment: Payment; activated: boolean; paidUntil: Date | null }
  | { ok: false; reason: "NO_EXISTE" | "MONTO_DISTINTO" | "OTRO_CONSULTORIO" };

/**
 * Aplica una transacción de Wompi a su pago. Si está aprobada, suma los meses una sola vez
 * (aunque Wompi repita el aviso o el doctor recargue la página de resultado).
 */
export async function applyTransaction(tx: WompiTransaction, opts: { expectClinicId?: string; now?: Date } = {}): Promise<ApplyResult> {
  const db = await getDb();
  const now = opts.now ?? new Date();
  const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.reference, tx.reference)).limit(1);
  if (!payment) return { ok: false, reason: "NO_EXISTE" };
  if (opts.expectClinicId && payment.clinicId !== opts.expectClinicId) return { ok: false, reason: "OTRO_CONSULTORIO" };
  if (tx.currency && tx.currency !== "COP") return { ok: false, reason: "MONTO_DISTINTO" };
  if (tx.amount_in_cents !== payment.amountCop * 100) return { ok: false, reason: "MONTO_DISTINTO" };

  const status = STATUS_MAP[tx.status] ?? "error";
  // Un pago ya aplicado no cambia de estado (p. ej. un aviso viejo de PENDING que llega tarde).
  if (payment.appliedAt) return { ok: true, payment, activated: false, paidUntil: null };

  if (status !== "aprobado") {
    const [updated] = await db
      .update(schema.payments)
      .set({ status, providerTransactionId: tx.id, paymentMethod: tx.payment_method_type ?? null, updatedAt: now })
      .where(eq(schema.payments.id, payment.id))
      .returning();
    return { ok: true, payment: updated, activated: false, paidUntil: null };
  }

  const result = await db.transaction(async (t) => {
    // Se marca como aplicado solo si nadie lo aplicó antes (dos avisos al mismo tiempo).
    const claimed = await t
      .update(schema.payments)
      .set({ status, providerTransactionId: tx.id, paymentMethod: tx.payment_method_type ?? null, appliedAt: now, updatedAt: now })
      .where(and(eq(schema.payments.id, payment.id), isNull(schema.payments.appliedAt)))
      .returning();
    if (!claimed.length) {
      const [current] = await t.select().from(schema.payments).where(eq(schema.payments.id, payment.id));
      return { ok: true as const, payment: current, activated: false, paidUntil: null };
    }
    const current = claimed[0];

    const [clinic] = await t.select().from(schema.clinics).where(eq(schema.clinics.id, payment.clinicId));
    const paidUntil = extendFrom(clinic.paidUntil, payment.months, now);
    // Una cuenta suspendida por el administrador recibe los meses, pero sigue suspendida hasta que él la revise.
    const accessStatus = clinic.accessStatus === "suspendida" ? "suspendida" : "activa";
    await t.update(schema.clinics).set({ accessStatus, plan: payment.plan, paidUntil }).where(eq(schema.clinics.id, clinic.id));
    await t.insert(schema.accessEvents).values({
      clinicId: clinic.id,
      kind: "pago",
      detail: `Pago Wompi ${payment.reference}: plan ${payment.plan}, ${payment.months} ${payment.months === 1 ? "mes" : "meses"}, $${payment.amountCop.toLocaleString("es-CO")}${tx.payment_method_type ? ` (${tx.payment_method_type})` : ""}`,
    });
    return { ok: true as const, payment: current, activated: accessStatus === "activa", paidUntil };
  });
  if (result.ok && result.activated && result.paidUntil) await sendActivatedEmail(payment.clinicId, result.paidUntil);
  return result;
}
