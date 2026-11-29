import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { getDb, schema } from "@/db";
import { messages } from "@/i18n/messages";
import { zonedToUtc } from "@/lib/time";
import { createClinic } from "./helpers";

/**
 * Aislamiento entre consultorios: un doctor con sesión en el consultorio A
 * no puede tocar nada del consultorio B aunque mande sus ids a mano.
 */
const session: { current?: unknown } = {};
vi.mock("@/lib/auth", () => ({
  requireUser: async () => session.current,
  requireAccount: async () => session.current,
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/i18n/server", () => ({ getMessages: async () => ({ m: messages.es, locale: "es" }), getLocale: async () => "es" }));

const panel = await import("@/app/actions/panel");

const MONDAY = "2030-01-07";
const active = { accessStatus: "activa" as const, paidUntil: new Date(Date.now() + 30 * 86_400_000) };

function form(data: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(data)) f.set(k, v);
  return f;
}

describe("aislamiento entre consultorios", () => {
  it("las acciones del panel ignoran ids de otro consultorio", async () => {
    const a = await createClinic(active);
    const b = await createClinic(active);
    const db = await getDb();
    const [ownerA] = await db
      .insert(schema.users)
      .values({ clinicId: a.clinic.id, name: "Dra. A", email: `a-${a.clinic.id}@prueba.test`, passwordHash: "x", role: "owner" })
      .returning();
    session.current = { clinic: a.clinic, user: ownerA };

    const at = (t: string) => zonedToUtc(MONDAY, t, b.clinic.timezone);
    const [apptB] = await db
      .insert(schema.appointments)
      .values({ clinicId: b.clinic.id, patientId: b.patient.id, serviceId: b.service.id, startsAt: at("09:00"), endsAt: at("09:30"), status: "confirmada" })
      .returning();
    const [faqB] = await db.insert(schema.faqs).values({ clinicId: b.clinic.id, question: "¿Dónde queda?", answer: "Centro" }).returning();
    const [offB] = await db.insert(schema.timeOff).values({ clinicId: b.clinic.id, startsAt: at("13:00"), endsAt: at("14:00") }).returning();
    const [contactB] = await db.insert(schema.clinicContacts).values({ clinicId: b.clinic.id, name: "Dr. B", phone: "573009998877" }).returning();
    const [waitB] = await db.insert(schema.waitlist).values({ clinicId: b.clinic.id, patientId: b.patient.id }).returning();

    await panel.setAppointmentStatus(form({ id: apptB.id, status: "cancelada" }));
    const moved = await panel.moveAppointment({}, form({ id: apptB.id, date: MONDAY, time: "10:00" }));
    await panel.toggleService(form({ id: b.service.id, active: "0" }));
    await panel.deleteFaq(form({ id: faqB.id }));
    await panel.deleteTimeOff(form({ id: offB.id }));
    await panel.removeContact(form({ id: contactB.id }));
    await panel.withdrawFromWaitlist(form({ id: waitB.id }));
    const fromWait = await panel.scheduleFromWaitlist({}, form({ id: waitB.id, date: MONDAY, time: "11:00", serviceId: b.service.id }));

    expect(moved?.ok).not.toBe(true);
    expect(fromWait?.ok).not.toBe(true);
    const [appt] = await db.select().from(schema.appointments).where(eq(schema.appointments.id, apptB.id));
    expect(appt.status).toBe("confirmada");
    expect(appt.startsAt.getTime()).toBe(at("09:00").getTime());
    const [service] = await db.select().from(schema.services).where(eq(schema.services.id, b.service.id));
    expect(service.active).toBe(true);
    expect(await db.select().from(schema.faqs).where(eq(schema.faqs.id, faqB.id))).toHaveLength(1);
    expect(await db.select().from(schema.timeOff).where(eq(schema.timeOff.id, offB.id))).toHaveLength(1);
    expect(await db.select().from(schema.clinicContacts).where(eq(schema.clinicContacts.id, contactB.id))).toHaveLength(1);
    const [wait] = await db.select().from(schema.waitlist).where(eq(schema.waitlist.id, waitB.id));
    expect(wait.status).not.toBe("retirada");
    expect(await db.select().from(schema.appointments).where(eq(schema.appointments.clinicId, b.clinic.id))).toHaveLength(1);
  });
});
