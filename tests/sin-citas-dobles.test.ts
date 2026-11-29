import { describe, expect, it } from "vitest";
import { getDb, schema } from "@/db";
import { isSlotClash } from "@/lib/availability";
import { zonedToUtc } from "@/lib/time";
import { createClinic } from "./helpers";

const MONDAY = "2030-01-07";

describe("la base impide dos citas a la misma hora", () => {
  it("rechaza una segunda cita que se cruza en el mismo consultorio", async () => {
    const { clinic, service, patient } = await createClinic();
    const db = await getDb();
    const at = (t: string) => zonedToUtc(MONDAY, t, clinic.timezone);
    const base = { clinicId: clinic.id, patientId: patient.id, serviceId: service.id };
    await db.insert(schema.appointments).values({ ...base, startsAt: at("09:00"), endsAt: at("09:30") });
    const err = await db
      .insert(schema.appointments)
      .values({ ...base, startsAt: at("09:15"), endsAt: at("09:45") })
      .then(() => null, (e: unknown) => e);
    expect(isSlotClash(err)).toBe(true);
    // Pegada justo al final sí se puede.
    await db.insert(schema.appointments).values({ ...base, startsAt: at("09:30"), endsAt: at("10:00") });
  });

  it("las canceladas no ocupan y otro consultorio no choca", async () => {
    const a = await createClinic();
    const b = await createClinic();
    const db = await getDb();
    const at = (t: string) => zonedToUtc(MONDAY, t, a.clinic.timezone);
    await db.insert(schema.appointments).values({
      clinicId: a.clinic.id, patientId: a.patient.id, serviceId: a.service.id,
      startsAt: at("11:00"), endsAt: at("11:30"), status: "cancelada",
    });
    await db.insert(schema.appointments).values({
      clinicId: a.clinic.id, patientId: a.patient.id, serviceId: a.service.id,
      startsAt: at("11:00"), endsAt: at("11:30"),
    });
    await db.insert(schema.appointments).values({
      clinicId: b.clinic.id, patientId: b.patient.id, serviceId: b.service.id,
      startsAt: at("11:00"), endsAt: at("11:30"),
    });
  });

  it("isSlotClash ignora otros errores", () => {
    expect(isSlotClash(new Error("otra cosa"))).toBe(false);
    expect(isSlotClash({ cause: { code: "23P01" } })).toBe(true);
  });
});
