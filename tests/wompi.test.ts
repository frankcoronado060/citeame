import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb, schema } from "@/db";
import { applyTransaction, createPayment, paymentAmount } from "@/lib/payments";
import { checkoutUrl, integritySignature, verifyEventChecksum, type WompiEvent } from "@/lib/wompi";
import { createClinic } from "./helpers";

describe("firma de integridad de Wompi", () => {
  it("coincide con el ejemplo de la documentación", () => {
    expect(integritySignature("sk8-438k4-xmxm392-sn2m", 2490000, "COP", "prod_integrity_Z5mMke9x0k8gpErbDqwrJXMqsI6SFli6")).toBe(
      "37c8407747e595535433ef8f6a811d853cd943046624a0ec04662b17bbf33bf5",
    );
  });

  it("incluye la fecha de expiración entre la moneda y el secreto", () => {
    const exp = "2023-06-09T20:28:50.000Z";
    const expected = createHash("sha256").update(`ref1100COP${exp}secreto`).digest("hex");
    expect(integritySignature("ref1", 100, "COP", "secreto", exp)).toBe(expected);
  });

  it("arma la URL del checkout con todos los campos", () => {
    const url = new URL(checkoutUrl({ publicKey: "pub_test_x", privateKey: "prv_test_x", integritySecret: "s", eventsSecret: "e" }, { reference: "R1", amountInCents: 13000000, redirectUrl: "https://citeame.co/activar/resultado" }));
    expect(url.origin + url.pathname).toBe("https://checkout.wompi.co/p/");
    expect(url.searchParams.get("public-key")).toBe("pub_test_x");
    expect(url.searchParams.get("amount-in-cents")).toBe("13000000");
    expect(url.searchParams.get("currency")).toBe("COP");
    expect(url.searchParams.get("signature:integrity")).toBe(integritySignature("R1", 13000000, "COP", "s"));
  });
});

function signedEvent(tx: Record<string, unknown>, secret: string): WompiEvent {
  const timestamp = 1530291411;
  const properties = ["transaction.id", "transaction.status", "transaction.amount_in_cents"];
  const checksum = createHash("sha256").update(`${tx.id}${tx.status}${tx.amount_in_cents}${timestamp}${secret}`).digest("hex").toUpperCase();
  return { event: "transaction.updated", data: { transaction: tx as never }, signature: { properties, checksum }, timestamp };
}

describe("avisos (eventos) de Wompi", () => {
  const tx = { id: "1234-1610641025-49201", status: "APPROVED", amount_in_cents: 4490000, reference: "R" };

  it("acepta un aviso bien firmado (también con el encabezado)", () => {
    const ev = signedEvent(tx, "test_events_abc");
    expect(verifyEventChecksum(ev, "test_events_abc")).toBe(true);
    expect(verifyEventChecksum(ev, "test_events_abc", ev.signature!.checksum)).toBe(true);
  });

  it("rechaza avisos con otro secreto o con datos cambiados", () => {
    const ev = signedEvent(tx, "test_events_abc");
    expect(verifyEventChecksum(ev, "otro_secreto")).toBe(false);
    const tampered = { ...ev, data: { transaction: { ...tx, amount_in_cents: 100 } as never } };
    expect(verifyEventChecksum(tampered, "test_events_abc")).toBe(false);
    expect(verifyEventChecksum({ ...ev, signature: undefined }, "test_events_abc")).toBe(false);
  });
});

describe("aplicar pagos a la cuenta", () => {
  const now = new Date("2026-11-29T15:00:00Z");

  it("un pago aprobado activa la cuenta y suma los meses una sola vez", async () => {
    const { clinic } = await createClinic({ accessStatus: "pendiente" });
    const payment = await createPayment(clinic.id, "pro", 3);
    expect(payment.amountCop).toBe(paymentAmount("pro", 3));
    const wtx = { id: "tx-1", reference: payment.reference, status: "APPROVED" as const, amount_in_cents: payment.amountCop * 100, currency: "COP", payment_method_type: "NEQUI" };

    const first = await applyTransaction(wtx, { now });
    expect(first.ok && first.activated).toBe(true);
    const db = await getDb();
    const [c1] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, clinic.id));
    expect(c1.accessStatus).toBe("activa");
    expect(c1.plan).toBe("pro");
    expect(c1.paidUntil?.toISOString()).toBe("2027-02-28T15:00:00.000Z");

    // Wompi repite el aviso y el doctor recarga la página: no se suman más meses.
    await applyTransaction(wtx, { now });
    await applyTransaction({ ...wtx, status: "PENDING" }, { now });
    const [c2] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, clinic.id));
    expect(c2.paidUntil?.toISOString()).toBe("2027-02-28T15:00:00.000Z");
    const [p] = await db.select().from(schema.payments).where(eq(schema.payments.id, payment.id));
    expect(p.status).toBe("aprobado");
    const events = await db.select().from(schema.accessEvents).where(eq(schema.accessEvents.clinicId, clinic.id));
    expect(events.filter((e) => e.kind === "pago")).toHaveLength(1);
  });

  it("no activa nada si el monto no coincide o el pago es de otro consultorio", async () => {
    const { clinic } = await createClinic({ accessStatus: "pendiente" });
    const { clinic: other } = await createClinic();
    const payment = await createPayment(clinic.id, "consultorio", 1);
    const base = { id: "tx-2", reference: payment.reference, status: "APPROVED" as const, currency: "COP" };
    expect(await applyTransaction({ ...base, amount_in_cents: 100 }, { now })).toEqual({ ok: false, reason: "MONTO_DISTINTO" });
    expect(await applyTransaction({ ...base, amount_in_cents: payment.amountCop * 100 }, { now, expectClinicId: other.id })).toEqual({ ok: false, reason: "OTRO_CONSULTORIO" });
    const db = await getDb();
    const [c] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, clinic.id));
    expect(c.accessStatus).toBe("pendiente");
  });

  it("un pago rechazado no activa, y una cuenta suspendida sigue suspendida aunque pague", async () => {
    const { clinic } = await createClinic({ accessStatus: "pendiente" });
    const p1 = await createPayment(clinic.id, "pro", 1);
    const r = await applyTransaction({ id: "tx-3", reference: p1.reference, status: "DECLINED", amount_in_cents: p1.amountCop * 100, currency: "COP" }, { now });
    expect(r.ok && r.payment.status).toBe("rechazado");

    const { clinic: sus } = await createClinic({ accessStatus: "suspendida" });
    const p2 = await createPayment(sus.id, "pro", 1);
    const r2 = await applyTransaction({ id: "tx-4", reference: p2.reference, status: "APPROVED", amount_in_cents: p2.amountCop * 100, currency: "COP" }, { now });
    expect(r2.ok && r2.activated).toBe(false);
    const db = await getDb();
    const [c] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, sus.id));
    expect(c.accessStatus).toBe("suspendida");
    expect(c.paidUntil).not.toBeNull();
  });
});
