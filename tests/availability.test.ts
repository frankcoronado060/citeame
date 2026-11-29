import { describe, expect, it } from "vitest";
import { getDb, schema } from "@/db";
import { getAvailableSlots, hasConflict, isBookable } from "@/lib/availability";
import { zonedToUtc } from "@/lib/time";
import { createClinic } from "./helpers";

const MONDAY = "2030-01-07"; // un lunes lejano, para que "ahora" no afecte
const NOW = new Date("2030-01-01T12:00:00Z");

describe("horas disponibles", () => {
  it("ofrece horas cada 15 minutos dentro del horario", async () => {
    const { clinic } = await createClinic();
    const slots = await getAvailableSlots(clinic, MONDAY, 30, NOW);
    expect(slots[0]).toBe("08:00");
    expect(slots).toContain("11:30"); // termina justo a las 12
    expect(slots).not.toContain("11:45"); // se pasaría de las 12
    expect(slots).toContain("14:00");
    expect(slots).not.toContain("12:00"); // hora de almuerzo
  });

  it("no ofrece nada el domingo (no atiende)", async () => {
    const { clinic } = await createClinic();
    expect(await getAvailableSlots(clinic, "2030-01-06", 30, NOW)).toEqual([]);
  });

  it("una cita ocupa su espacio y los que se le cruzan", async () => {
    const { clinic, service, patient } = await createClinic();
    const db = await getDb();
    await db.insert(schema.appointments).values({
      clinicId: clinic.id,
      patientId: patient.id,
      serviceId: service.id,
      startsAt: zonedToUtc(MONDAY, "09:00", clinic.timezone),
      endsAt: zonedToUtc(MONDAY, "09:30", clinic.timezone),
    });
    const slots = await getAvailableSlots(clinic, MONDAY, 30, NOW);
    expect(slots).not.toContain("08:45"); // terminaría 9:15, se cruza
    expect(slots).not.toContain("09:00");
    expect(slots).not.toContain("09:15");
    expect(slots).toContain("09:30");
    expect(slots).toContain("08:30");
  });

  it("una cita cancelada libera el espacio", async () => {
    const { clinic, service, patient } = await createClinic();
    const db = await getDb();
    await db.insert(schema.appointments).values({
      clinicId: clinic.id,
      patientId: patient.id,
      serviceId: service.id,
      startsAt: zonedToUtc(MONDAY, "10:00", clinic.timezone),
      endsAt: zonedToUtc(MONDAY, "10:30", clinic.timezone),
      status: "cancelada",
    });
    expect(await getAvailableSlots(clinic, MONDAY, 30, NOW)).toContain("10:00");
  });

  it("los días bloqueados y los horarios apartados no se ofrecen", async () => {
    const { clinic } = await createClinic();
    const db = await getDb();
    await db.insert(schema.timeOff).values({
      clinicId: clinic.id,
      startsAt: zonedToUtc(MONDAY, "14:00", clinic.timezone),
      endsAt: zonedToUtc(MONDAY, "18:00", clinic.timezone),
    });
    await db.insert(schema.slotHolds).values({
      clinicId: clinic.id,
      startsAt: zonedToUtc(MONDAY, "08:00", clinic.timezone),
      endsAt: zonedToUtc(MONDAY, "08:30", clinic.timezone),
      expiresAt: new Date("2099-01-01T00:00:00Z"),
    });
    const slots = await getAvailableSlots(clinic, MONDAY, 30, NOW);
    expect(slots).not.toContain("14:00");
    expect(slots).not.toContain("08:00");
    expect(slots).toContain("08:30");
  });

  it("un horario apartado vencido vuelve a estar libre", async () => {
    const { clinic } = await createClinic();
    const db = await getDb();
    await db.insert(schema.slotHolds).values({
      clinicId: clinic.id,
      startsAt: zonedToUtc(MONDAY, "08:00", clinic.timezone),
      endsAt: zonedToUtc(MONDAY, "08:30", clinic.timezone),
      expiresAt: new Date("2029-12-31T00:00:00Z"),
    });
    expect(await getAvailableSlots(clinic, MONDAY, 30, NOW)).toContain("08:00");
  });

  it("respeta la anticipación mínima", async () => {
    const { clinic } = await createClinic({ minNoticeMinutes: 120 });
    const now = zonedToUtc(MONDAY, "08:10", clinic.timezone);
    const slots = await getAvailableSlots(clinic, MONDAY, 30, now);
    expect(slots).not.toContain("10:00");
    expect(slots).toContain("10:15");
  });
});

describe("choques y validación al agendar", () => {
  it("detecta el choque y deja mover una cita sin chocar consigo misma", async () => {
    const { clinic, service, patient } = await createClinic();
    const db = await getDb();
    const startsAt = zonedToUtc(MONDAY, "15:00", clinic.timezone);
    const endsAt = zonedToUtc(MONDAY, "15:30", clinic.timezone);
    const [appt] = await db
      .insert(schema.appointments)
      .values({ clinicId: clinic.id, patientId: patient.id, serviceId: service.id, startsAt, endsAt })
      .returning();
    expect(await hasConflict(clinic.id, startsAt, endsAt)).toBe(true);
    expect(await hasConflict(clinic.id, startsAt, endsAt, appt.id)).toBe(false);
  });

  it("isBookable rechaza fuera de horario y acepta dentro", async () => {
    const { clinic } = await createClinic();
    expect(await isBookable(clinic, MONDAY, "12:15", 30, undefined, NOW)).toEqual({ ok: false, reason: "FUERA_DE_HORARIO" });
    expect((await isBookable(clinic, MONDAY, "08:00", 30, undefined, NOW)).ok).toBe(true);
  });

  it("los consultorios no ven las citas de otros", async () => {
    const a = await createClinic();
    const b = await createClinic();
    const db = await getDb();
    await db.insert(schema.appointments).values({
      clinicId: a.clinic.id,
      patientId: a.patient.id,
      startsAt: zonedToUtc(MONDAY, "08:00", a.clinic.timezone),
      endsAt: zonedToUtc(MONDAY, "08:30", a.clinic.timezone),
    });
    expect(await getAvailableSlots(b.clinic, MONDAY, 30, NOW)).toContain("08:00");
  });
});
