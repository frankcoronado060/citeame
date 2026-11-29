import { eq, sql } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { getDb, schema } from "@/db";
import { messages } from "@/i18n/messages";
import { audit, sanitizeDetail } from "@/lib/audit";
import { createClinic } from "./helpers";

const session: { current?: unknown } = {};
vi.mock("@/lib/auth", () => ({ requireUser: async () => session.current, requireAccount: async () => session.current }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/i18n/server", () => ({ getMessages: async () => ({ m: messages.es, locale: "es" }), getLocale: async () => "es" }));

const panel = await import("@/app/actions/panel");
const active = { accessStatus: "activa" as const, paidUntil: new Date(Date.now() + 30 * 86_400_000) };

function form(data: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(data)) f.set(k, v);
  return f;
}

describe("registro de auditoría", () => {
  it("no guarda campos sensibles", () => {
    const d = sanitizeDetail({ status: "cancelada", password: "x", manageToken: "y", notes: "dolor", motivoFallo: "ocupado", when: new Date("2030-01-01T00:00:00Z") });
    expect(d).toEqual({ status: "cancelada", when: "2030-01-01T00:00:00.000Z" });
  });

  it("solo se agregan filas: la base impide cambiarlas o borrarlas", async () => {
    const { clinic } = await createClinic();
    await audit({ clinicId: clinic.id, actor: { type: "sistema" }, action: "prueba", module: "panel" });
    const db = await getDb();
    await expect(db.update(schema.auditEvents).set({ ok: false }).where(eq(schema.auditEvents.clinicId, clinic.id))).rejects.toThrow();
    await expect(db.delete(schema.auditEvents).where(eq(schema.auditEvents.clinicId, clinic.id))).rejects.toThrow();
    await expect(db.execute(sql`truncate audit_events`)).rejects.toThrow();
    expect(await db.select().from(schema.auditEvents).where(eq(schema.auditEvents.clinicId, clinic.id))).toHaveLength(1);
  });

  it("anota quién creó y canceló una cita en el panel, y el intento sobre otro consultorio", async () => {
    const a = await createClinic(active);
    const b = await createClinic(active);
    const db = await getDb();
    const [owner] = await db
      .insert(schema.users)
      .values({ clinicId: a.clinic.id, name: "Dra. A", email: `aud-${a.clinic.id}@prueba.test`, passwordHash: "x", role: "owner" })
      .returning();
    session.current = { clinic: a.clinic, user: owner };

    const res = await panel.createAppointment({}, form({ patientId: a.patient.id, serviceId: a.service.id, date: "2030-01-07", time: "09:00" }));
    expect(res.ok).toBe(true);
    const [appt] = await db.select().from(schema.appointments).where(eq(schema.appointments.clinicId, a.clinic.id));
    await panel.setAppointmentStatus(form({ id: appt.id, status: "cancelada" }));

    const [apptB] = await db
      .insert(schema.appointments)
      .values({ clinicId: b.clinic.id, patientId: b.patient.id, serviceId: b.service.id, startsAt: new Date("2030-01-07T15:00:00Z"), endsAt: new Date("2030-01-07T15:30:00Z") })
      .returning();
    await panel.setAppointmentStatus(form({ id: apptB.id, status: "cancelada" }));

    const rows = await db.select().from(schema.auditEvents).where(eq(schema.auditEvents.clinicId, a.clinic.id));
    const byAction = (act: string) => rows.filter((r) => r.action === act);
    expect(byAction("cita.crear")[0]).toMatchObject({ actorType: "usuario", actorId: owner.id, module: "panel", resourceId: appt.id, ok: true });
    expect(byAction("cita.cancelar").find((r) => r.resourceId === appt.id)?.ok).toBe(true);
    expect(byAction("cita.cancelar").find((r) => r.resourceId === apptB.id)?.ok).toBe(false);
  });
});
