import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb, schema } from "@/db";
import { zonedToUtc } from "@/lib/time";
import { createClinic } from "./helpers";

const sent: { to: string; name: string; params: string[] }[] = [];
const pushes: { title: string; body: string }[] = [];
const mails: { to: string; subject: string; text: string }[] = [];

vi.mock("@/lib/whatsapp", async (orig) => {
  const real = await orig<typeof import("@/lib/whatsapp")>();
  return {
    ...real,
    sendTemplate: async (_pid: string, to: string, name: string, _lang: string, params: string[]) => {
      sent.push({ to, name, params });
      return `wamid.${sent.length}`;
    },
  };
});
vi.mock("@/lib/push", async (orig) => ({
  ...(await orig<typeof import("@/lib/push")>()),
  notifyClinic: async (_c: string, m: { title: string; body: string }) => {
    pushes.push(m);
    return 1;
  },
}));
vi.mock("@/lib/email", () => ({
  emailConfigured: () => Boolean(process.env.TEST_EMAIL_ON),
  sendEmail: async (m: { to: string; subject: string; text: string }) => {
    mails.push(m);
    return true;
  },
}));

const { sendDueReminders, whatsappRemindersOn } = await import("@/lib/reminders");
const { slotFreed } = await import("@/lib/waitlist-notify");
const { reportServerError, resetErrorAlerts, scrubError } = await import("@/lib/error-alerts");

const MONDAY = "2030-01-07";
const ENV = ["WHATSAPP_TOKEN", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN", "WHATSAPP_TEMPLATE_RECORDATORIO", "WHATSAPP_TEMPLATE_ESPERA", "TEST_EMAIL_ON", "ALERT_EMAIL"];

function whatsappOn() {
  process.env.WHATSAPP_TOKEN = "t";
  process.env.WHATSAPP_APP_SECRET = "s";
  process.env.WHATSAPP_VERIFY_TOKEN = "v";
  process.env.WHATSAPP_TEMPLATE_RECORDATORIO = "recordatorio_cita";
  process.env.WHATSAPP_TEMPLATE_ESPERA = "hora_liberada";
}

beforeEach(() => {
  sent.length = 0;
  pushes.length = 0;
  mails.length = 0;
});
afterEach(() => {
  for (const k of ENV) delete process.env[k];
});

async function setup() {
  const c = await createClinic({ accessStatus: "activa", paidUntil: new Date("2031-01-01T00:00:00Z"), whatsappPhoneNumberId: `pid-${Math.random()}` });
  const db = await getDb();
  await db.update(schema.patients).set({ dataConsentAt: new Date("2029-12-01T00:00:00Z"), email: "paciente@prueba.test" }).where(eq(schema.patients.id, c.patient.id));
  const at = (t: string) => zonedToUtc(MONDAY, t, c.clinic.timezone);
  return { ...c, db, at };
}

describe("recordatorios automáticos", () => {
  it("manda WhatsApp a las citas de las próximas 26 h, una sola vez, y no a canceladas ni sin autorización", async () => {
    whatsappOn();
    const { clinic, service, patient, db, at } = await setup();
    const [other] = await db.insert(schema.patients).values({ clinicId: clinic.id, name: "Sin Permiso", phone: "573009999999" }).returning();
    const base = { clinicId: clinic.id, serviceId: service.id };
    await db.insert(schema.appointments).values([
      { ...base, patientId: patient.id, startsAt: at("09:00"), endsAt: at("09:30"), manageToken: `tok-${clinic.id}-a-largo` },
      { ...base, patientId: patient.id, startsAt: at("10:00"), endsAt: at("10:30"), status: "cancelada" },
      { ...base, patientId: other.id, startsAt: at("11:00"), endsAt: at("11:30") },
      { ...base, patientId: patient.id, startsAt: zonedToUtc("2030-01-09", "09:00", clinic.timezone), endsAt: zonedToUtc("2030-01-09", "09:30", clinic.timezone) },
    ]);
    const now = new Date(at("09:00").getTime() - 20 * 3_600_000); // 20 h antes

    const r = await sendDueReminders(now);
    const mine = sent.filter((s) => s.to === patient.phone);
    expect(mine).toHaveLength(1);
    expect(mine[0].name).toBe("recordatorio_cita");
    expect(mine[0].params[0]).toBe("Paciente");
    expect(mine[0].params[3]).toContain(`/cita/tok-${clinic.id}-a-largo`);
    expect(sent.find((s) => s.to === other.phone)).toBeUndefined();
    expect(r.whatsapp).toBeGreaterThanOrEqual(1);

    sent.length = 0;
    await sendDueReminders(now);
    expect(sent.filter((s) => s.to === patient.phone)).toHaveLength(0);

    const audits = await db.select().from(schema.auditEvents).where(eq(schema.auditEvents.clinicId, clinic.id));
    expect(audits.some((a) => a.action === "cita.recordatorio")).toBe(true);
  });

  it("sin WhatsApp usa el correo; sin ningún canal no marca nada (queda para cuando se conecte)", async () => {
    const { clinic, service, patient, db, at } = await setup();
    const [appt] = await db
      .insert(schema.appointments)
      .values({ clinicId: clinic.id, patientId: patient.id, serviceId: service.id, startsAt: at("14:00"), endsAt: at("14:30") })
      .returning();
    const now = new Date(at("14:00").getTime() - 5 * 3_600_000);

    await sendDueReminders(now);
    let [row] = await db.select().from(schema.appointments).where(eq(schema.appointments.id, appt.id));
    expect(row.reminderSentAt).toBeNull();
    expect(whatsappRemindersOn(clinic)).toBe(false);

    process.env.TEST_EMAIL_ON = "1";
    await sendDueReminders(now);
    [row] = await db.select().from(schema.appointments).where(eq(schema.appointments.id, appt.id));
    expect(row.reminderSentAt).not.toBeNull();
    expect(mails.some((m) => m.to === "paciente@prueba.test" && m.subject.includes(clinic.doctorName))).toBe(true);
  });
});

describe("aviso automático a la lista de espera", () => {
  it("al liberarse una hora avisa por WhatsApp a los primeros que la quieren y al doctor", async () => {
    whatsappOn();
    const { clinic, service, db, at } = await setup();
    const people = await db
      .insert(schema.patients)
      .values([1, 2, 3, 4, 5].map((i) => ({ clinicId: clinic.id, name: `Espera ${i}`, phone: `57311${clinic.id.slice(0, 4)}00${i}`, dataConsentAt: new Date("2029-12-01T00:00:00Z") })))
      .returning();
    await db.insert(schema.waitlist).values([
      { clinicId: clinic.id, patientId: people[0].id, preferredDate: MONDAY, preferredSlot: "manana" },
      { clinicId: clinic.id, patientId: people[1].id, preferredSlot: "tarde" }, // otra franja: no
      { clinicId: clinic.id, patientId: people[2].id, preferredDate: "2030-01-08" }, // otro día: no
      { clinicId: clinic.id, patientId: people[3].id },
      { clinicId: clinic.id, patientId: people[4].id, serviceId: service.id },
    ]);
    const now = new Date("2030-01-01T12:00:00Z");
    const r = await slotFreed(clinic, { id: "x", startsAt: at("09:00"), endsAt: at("09:30"), serviceId: service.id }, now);

    expect(r).toEqual({ matches: 3, messaged: 3 });
    expect(sent.map((s) => s.to).sort()).toEqual([people[0].phone, people[3].phone, people[4].phone].sort());
    expect(sent[0].params[3]).toContain(`/${clinic.slug}`);
    expect(pushes.at(-1)?.title).toBe("Se liberó una hora");
    const list = await db.select().from(schema.waitlist).where(eq(schema.waitlist.clinicId, clinic.id));
    expect(list.filter((w) => w.status === "avisada")).toHaveLength(3);
  });

  it("no avisa si la hora ya pasó o si otra cita sigue ocupándola", async () => {
    whatsappOn();
    const { clinic, service, patient, db, at } = await setup();
    await db.insert(schema.waitlist).values({ clinicId: clinic.id, patientId: patient.id });
    await db.insert(schema.appointments).values({ clinicId: clinic.id, patientId: patient.id, serviceId: service.id, startsAt: at("09:00"), endsAt: at("09:30") });
    const slot = { id: "x", startsAt: at("09:00"), endsAt: at("09:30"), serviceId: service.id };
    expect((await slotFreed(clinic, slot, new Date("2030-01-01T12:00:00Z"))).matches).toBe(0);
    expect((await slotFreed(clinic, { ...slot, startsAt: at("15:00"), endsAt: at("15:30") }, new Date("2031-01-01T00:00:00Z"))).matches).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("sin plantilla de WhatsApp igual le avisa al doctor", async () => {
    const { clinic, service, patient, db, at } = await setup();
    await db.insert(schema.waitlist).values({ clinicId: clinic.id, patientId: patient.id });
    const r = await slotFreed(clinic, { id: "y", startsAt: at("16:00"), endsAt: at("16:30"), serviceId: service.id }, new Date("2030-01-01T12:00:00Z"));
    expect(r).toEqual({ matches: 1, messaged: 0 });
    expect(sent).toHaveLength(0);
    expect(pushes.at(-1)?.body).toContain("1 en lista de espera");
  });
});

describe("alertas de errores", () => {
  it("tapa datos personales y manda como máximo un correo cada 15 minutos", async () => {
    expect(scrubError("Key (phone)=(573001234567) de ana@correo.com")).toBe("Key (phone)=([número]) de [correo]");
    resetErrorAlerts();
    process.env.TEST_EMAIL_ON = "1";
    process.env.ALERT_EMAIL = "alertas@prueba.test";
    const t0 = 1_000_000_000_000;
    expect(await reportServerError(new Error("falló 1"), { path: "/x", method: "GET" }, t0)).toBe(true);
    expect(await reportServerError(new Error("falló 2"), { path: "/x", method: "GET" }, t0 + 60_000)).toBe(false);
    expect(await reportServerError(new Error("falló 3"), { path: "/x", method: "GET" }, t0 + 16 * 60_000)).toBe(true);
    expect(mails.at(-1)?.text).toContain("1 error(es) más");
  });
});
