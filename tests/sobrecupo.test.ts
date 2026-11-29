import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { getDb, schema } from "@/db";
import { messages } from "@/i18n/messages";
import { isSlotClash } from "@/lib/availability";
import { zonedToUtc } from "@/lib/time";
import { createClinic } from "./helpers";

const session: { current?: unknown } = {};
vi.mock("@/lib/auth", () => ({ requireUser: async () => session.current, requireAccount: async () => session.current }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/i18n/server", () => ({ getMessages: async () => ({ m: messages.es, locale: "es" }), getLocale: async () => "es" }));
vi.mock("@/lib/rate-limit", async (orig) => ({ ...(await orig<typeof import("@/lib/rate-limit")>()), clientIp: async () => `ip-${Math.random()}` }));

const panel = await import("@/app/actions/panel");
const { bookAppointment } = await import("@/app/actions/public");

const MONDAY = "2030-01-07";
const active = { accessStatus: "activa" as const, paidUntil: new Date("2031-01-01T00:00:00Z"), pagePublished: true };

function form(data: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(data)) f.set(k, v);
  return f;
}

async function setup() {
  const c = await createClinic(active);
  const db = await getDb();
  const [owner] = await db
    .insert(schema.users)
    .values({ clinicId: c.clinic.id, name: "Dra.", email: `sc-${c.clinic.id}@prueba.test`, passwordHash: "x", role: "owner" })
    .returning();
  session.current = { clinic: c.clinic, user: owner };
  const at = (t: string) => zonedToUtc(MONDAY, t, c.clinic.timezone);
  return { ...c, db, at };
}

describe("solo las citas activas ocupan el horario, y el sobrecupo del doctor", () => {
  it("una cita 'no asistió' o 'completada' no impide agendar otra a esa hora", async () => {
    const { clinic, service, patient, db, at } = await setup();
    const base = { clinicId: clinic.id, patientId: patient.id, serviceId: service.id, startsAt: at("09:00"), endsAt: at("09:30") };
    await db.insert(schema.appointments).values({ ...base, status: "no_asistio" });
    await db.insert(schema.appointments).values({ ...base, status: "completada" });
    await db.insert(schema.appointments).values({ ...base, status: "confirmada" });
    const res = await panel.createAppointment({}, form({ patientId: patient.id, serviceId: service.id, date: MONDAY, time: "10:00" }));
    expect(res.ok).toBe(true);
  });

  it("el doctor puede agendar un sobrecupo después de confirmar el aviso", async () => {
    const { clinic, service, patient, db } = await setup();
    const data = { patientId: patient.id, serviceId: service.id, date: MONDAY, time: "11:00" };
    expect((await panel.createAppointment({}, form(data))).ok).toBe(true);

    const ask = await panel.createAppointment({}, form(data));
    expect(ask.ok).not.toBe(true);
    expect(ask.error).toBe(messages.es.settings.actions.overbookAsk);
    expect(ask.values?.askOverbook).toBe("1");

    const over = await panel.createAppointment({}, form({ ...data, sobrecupo: "1" }));
    expect(over.ok).toBe(true);
    const rows = await db.select().from(schema.appointments).where(eq(schema.appointments.clinicId, clinic.id));
    expect(rows).toHaveLength(2);
    expect(rows.filter((r) => r.overbooked)).toHaveLength(1);
  });

  it("no hay sobrecupo sobre un día bloqueado", async () => {
    const { clinic, service, patient, db, at } = await setup();
    await db.insert(schema.timeOff).values({ clinicId: clinic.id, startsAt: at("08:00"), endsAt: at("12:00") });
    const res = await panel.createAppointment({}, form({ patientId: patient.id, serviceId: service.id, date: MONDAY, time: "09:00", sobrecupo: "1" }));
    expect(res.error).toBe(messages.es.settings.actions.slotTaken);
  });

  it("la reserva pública sobre una cita activa se rechaza (y sobre un sobrecupo también)", async () => {
    const { clinic, service, patient, db, at } = await setup();
    await db.insert(schema.appointments).values({ clinicId: clinic.id, patientId: patient.id, serviceId: service.id, startsAt: at("14:00"), endsAt: at("14:30") });
    await db.insert(schema.appointments).values({ clinicId: clinic.id, patientId: patient.id, serviceId: service.id, startsAt: at("15:00"), endsAt: at("15:30"), overbooked: true });
    const book = (time: string) =>
      bookAppointment({ slug: clinic.slug, serviceId: service.id, date: MONDAY, time, name: "Paciente Nuevo", phone: `300${Math.floor(1e7 + Math.random() * 9e7)}`, consent: "on" });
    expect((await book("14:00")).ok).toBe(false);
    expect((await book("15:00")).ok).toBe(false);
    expect((await book("16:00")).ok).toBe(true);
  });

  it("en la base, una cita normal no se puede cruzar con una activa, pero el sobrecupo sí", async () => {
    const { clinic, service, patient, db, at } = await setup();
    const base = { clinicId: clinic.id, patientId: patient.id, serviceId: service.id, startsAt: at("16:30"), endsAt: at("17:00") };
    await db.insert(schema.appointments).values(base);
    const err = await db.insert(schema.appointments).values(base).then(() => null, (e: unknown) => e);
    expect(isSlotClash(err)).toBe(true);
    await db.insert(schema.appointments).values({ ...base, overbooked: true });
  });
});
