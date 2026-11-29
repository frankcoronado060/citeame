import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { getDb, schema } from "@/db";
import { messages } from "@/i18n/messages";
import { buildCalendar, foldLine, googleCalendarUrl, icsDate, icsText } from "@/lib/ics";
import { zonedToUtc } from "@/lib/time";
import { createClinic } from "./helpers";

const session: { current?: unknown } = {};
vi.mock("@/lib/auth", () => ({ requireUser: async () => session.current, requireAccount: async () => session.current }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/i18n/server", () => ({ getMessages: async () => ({ m: messages.es, locale: "es" }), getLocale: async () => "es" }));

const { clinicCalendarFeed, appointmentIcs } = await import("@/lib/calendar-feed");
const calendarActions = await import("@/app/actions/calendar");

const MONDAY = "2030-01-07";
const NOW = new Date("2030-01-01T12:00:00Z");

describe("formato de calendario (iCalendar)", () => {
  it("fechas en UTC, texto escapado y líneas de máximo 75 bytes con CRLF", () => {
    expect(icsDate(new Date("2030-01-07T15:00:00.000Z"))).toBe("20300107T150000Z");
    expect(icsText("Hola, sí; a\\b\nfin")).toBe("Hola\\, sí\\; a\\\\b\\nfin");
    const long = "DESCRIPTION:" + "á".repeat(100);
    const folded = foldLine(long);
    for (const l of folded.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe(long);
    const cal = buildCalendar({ name: "X", events: [{ uid: "1@c", start: new Date(0), end: new Date(60_000), summary: "A", alarms: [120] }], now: NOW });
    expect(cal.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(cal.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(cal).toContain("TRIGGER:-PT120M");
  });

  it("arma el link de Google Calendar", () => {
    const url = new URL(googleCalendarUrl({ start: new Date("2030-01-07T15:00:00Z"), end: new Date("2030-01-07T15:30:00Z"), title: "Cita con Dra. X" }));
    expect(url.hostname).toBe("calendar.google.com");
    expect(url.searchParams.get("dates")).toBe("20300107T150000Z/20300107T153000Z");
    expect(url.searchParams.get("text")).toBe("Cita con Dra. X");
  });
});

describe("link privado de calendario del doctor", () => {
  async function setup(role: "owner" | "staff" = "owner") {
    const c = await createClinic({ accessStatus: "activa", paidUntil: new Date("2031-01-01T00:00:00Z") });
    const db = await getDb();
    const [user] = await db
      .insert(schema.users)
      .values({ clinicId: c.clinic.id, name: "Dra.", email: `cal-${role}-${c.clinic.id}@prueba.test`, passwordHash: "x", role })
      .returning();
    session.current = { clinic: c.clinic, user };
    const at = (t: string) => zonedToUtc(MONDAY, t, c.clinic.timezone);
    const base = { clinicId: c.clinic.id, patientId: c.patient.id, serviceId: c.service.id };
    await db.insert(schema.appointments).values([
      { ...base, startsAt: at("09:00"), endsAt: at("09:30"), status: "confirmada", notes: "dolor de cabeza fuerte" },
      { ...base, startsAt: at("10:00"), endsAt: at("10:30"), status: "pendiente" },
      { ...base, startsAt: at("11:00"), endsAt: at("11:30"), status: "cancelada" },
      { ...base, startsAt: at("14:00"), endsAt: at("14:30"), status: "no_asistio" },
      { ...base, startsAt: at("09:00"), endsAt: at("09:30"), status: "confirmada", overbooked: true },
    ]);
    return { ...c, db };
  }

  it("sin link no hay calendario; el link creado muestra solo citas activas, sin nombres ni notas", async () => {
    const { clinic, patient, db } = await setup();
    expect(await clinicCalendarFeed("token-que-no-existe-0000000000", NOW)).toBeNull();

    const res = await calendarActions.createCalendarLink();
    expect(res.ok).toBe(true);
    const token = res.url!.split("/").pop()!;
    const ics = (await clinicCalendarFeed(token, NOW))!;
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3); // confirmada, pendiente y sobrecupo
    expect(ics).not.toContain(patient.name);
    expect(ics).not.toContain("dolor");
    expect(ics).toContain("SUMMARY:Cita · Consulta\r\n");
    expect(ics).toContain("(por confirmar)");
    expect(ics).toContain("STATUS:TENTATIVE");
    expect(ics).toContain("SUMMARY:Sobrecupo · Cita · Consulta");

    await calendarActions.setCalendarShowNames(true);
    expect(await clinicCalendarFeed(token, NOW)).toContain(patient.name);

    // Cambiar el link apaga el anterior; apagarlo apaga todo.
    const again = await calendarActions.createCalendarLink();
    const newToken = again.url!.split("/").pop()!;
    expect(await clinicCalendarFeed(token, NOW)).toBeNull();
    expect(await clinicCalendarFeed(newToken, NOW)).not.toBeNull();
    await calendarActions.disableCalendarLink();
    expect(await clinicCalendarFeed(newToken, NOW)).toBeNull();
    const [row] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, clinic.id));
    expect(row.calendarToken).toBeNull();
  });

  it("la secretaria no puede crear el link", async () => {
    await setup("staff");
    const res = await calendarActions.createCalendarLink();
    expect(res.ok).not.toBe(true);
    expect(res.error).toBe(messages.es.settings.settings.calendar.ownerOnly);
  });
});

describe("cita del paciente para su calendario", () => {
  it("trae la cita con recordatorios, y nada si está cancelada", async () => {
    const { clinic, service, patient } = await createClinic({ address: "Calle 1 # 2-3", city: "Bogotá" });
    const db = await getDb();
    const at = (t: string) => zonedToUtc(MONDAY, t, clinic.timezone);
    const [a] = await db
      .insert(schema.appointments)
      .values({ clinicId: clinic.id, patientId: patient.id, serviceId: service.id, startsAt: at("09:00"), endsAt: at("09:30"), manageToken: "token-de-prueba-largo-123456" })
      .returning();
    const ics = (await appointmentIcs("token-de-prueba-largo-123456", "es", NOW))!;
    expect(ics).toContain(`SUMMARY:Cita con ${clinic.doctorName}`);
    expect(ics).toContain("TRIGGER:-PT1440M");
    expect(ics).toContain("Calle 1 # 2-3");
    await db.update(schema.appointments).set({ status: "cancelada" }).where(eq(schema.appointments.id, a.id));
    expect(await appointmentIcs("token-de-prueba-largo-123456", "es", NOW)).toBeNull();
  });
});
