import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb, schema } from "@/db";
import { accessState, addMonths, extendFrom, generateAccessCode, isClinicActive, normalizeCode, redeemAccessCode } from "@/lib/access";
import { createClinic } from "./helpers";

describe("estado de la cuenta", () => {
  const now = new Date("2026-11-28T12:00:00Z");
  const future = new Date("2026-12-28T12:00:00Z");
  const past = new Date("2026-10-28T12:00:00Z");

  it("solo está activa si fue activada y no ha vencido", () => {
    expect(isClinicActive({ accessStatus: "activa", paidUntil: future }, now)).toBe(true);
    expect(isClinicActive({ accessStatus: "activa", paidUntil: past }, now)).toBe(false);
    expect(isClinicActive({ accessStatus: "activa", paidUntil: null }, now)).toBe(false);
    expect(isClinicActive({ accessStatus: "pendiente", paidUntil: future }, now)).toBe(false);
    expect(isClinicActive({ accessStatus: "suspendida", paidUntil: future }, now)).toBe(false);
  });

  it("distingue pendiente, vencida y suspendida", () => {
    expect(accessState({ accessStatus: "pendiente", paidUntil: null }, now)).toBe("pendiente");
    expect(accessState({ accessStatus: "activa", paidUntil: past }, now)).toBe("vencida");
    expect(accessState({ accessStatus: "suspendida", paidUntil: future }, now)).toBe("suspendida");
  });

  it("suma meses sin saltarse fin de mes", () => {
    expect(addMonths(new Date("2026-01-31T00:00:00Z"), 1).toISOString().slice(0, 10)).toBe("2026-02-28");
    expect(addMonths(new Date("2026-11-15T00:00:00Z"), 3).toISOString().slice(0, 10)).toBe("2027-02-15");
  });

  it("renovar antes de vencer suma desde el vencimiento, no desde hoy", () => {
    expect(extendFrom(future, 1, now).toISOString().slice(0, 10)).toBe("2027-01-28");
    expect(extendFrom(past, 1, now).toISOString().slice(0, 10)).toBe("2026-12-28");
  });
});

describe("códigos de acceso", () => {
  it("tienen formato fácil de dictar y se normalizan", () => {
    const code = generateAccessCode();
    expect(code).toMatch(/^CITE-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(normalizeCode(" cite-abcd-2345 ")).toBe("CITE-ABCD-2345");
  });

  it("activan la cuenta una sola vez", async () => {
    const { clinic } = await createClinic();
    const db = await getDb();
    const code = generateAccessCode();
    await db.insert(schema.accessCodes).values({ code, plan: "consultorio", months: 2 });

    const first = await redeemAccessCode(clinic.id, code.toLowerCase());
    expect(first.ok).toBe(true);
    const [after] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, clinic.id));
    expect(after.accessStatus).toBe("activa");
    expect(after.plan).toBe("consultorio");
    expect(isClinicActive(after)).toBe(true);

    const other = await createClinic();
    const second = await redeemAccessCode(other.clinic.id, code);
    expect(second).toEqual({ ok: false, error: "Ese código ya se usó." });
  });

  it("rechaza códigos vencidos, anulados o inexistentes", async () => {
    const { clinic } = await createClinic();
    const db = await getDb();
    const expired = generateAccessCode();
    const revoked = generateAccessCode();
    await db.insert(schema.accessCodes).values([
      { code: expired, expiresAt: new Date("2020-01-01T00:00:00Z") },
      { code: revoked, revoked: true },
    ]);
    expect((await redeemAccessCode(clinic.id, expired)).ok).toBe(false);
    expect((await redeemAccessCode(clinic.id, revoked)).ok).toBe(false);
    expect((await redeemAccessCode(clinic.id, "CITE-NOEX-ISTE")).ok).toBe(false);
  });
});
