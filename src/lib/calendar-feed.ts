import "server-only";
import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/i18n/config";
import { messages } from "@/i18n/messages";
import { buildCalendar, type IcsEvent } from "@/lib/ics";
import { loadByToken } from "@/lib/manage";
import { appUrl, manageUrl } from "@/lib/tokens";

const PAST_DAYS = 30;
const FUTURE_DAYS = 180;

/**
 * Agenda del consultorio en formato iCalendar para el link privado del doctor.
 * Solo lectura. Por defecto no lleva el nombre del paciente (datos de salud que pasan
 * a Google, Apple o Microsoft); el doctor puede activarlo. Nunca lleva notas ni motivos.
 */
export async function clinicCalendarFeed(token: string, now = new Date()): Promise<string | null> {
  if (!token || token.length < 24) return null;
  const db = await getDb();
  const [clinic] = await db.select().from(schema.clinics).where(eq(schema.clinics.calendarToken, token)).limit(1);
  if (!clinic) return null;

  const [owner] = await db
    .select({ locale: schema.users.locale })
    .from(schema.users)
    .where(and(eq(schema.users.clinicId, clinic.id), eq(schema.users.role, "owner")))
    .limit(1);
  const locale = isLocale(owner?.locale) ? owner.locale : DEFAULT_LOCALE;
  const t = messages[locale].settings.calendarFeed;

  const rows = await db
    .select({ appointment: schema.appointments, serviceName: schema.services.name, patientName: schema.patients.name })
    .from(schema.appointments)
    .innerJoin(schema.patients, eq(schema.appointments.patientId, schema.patients.id))
    .leftJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
    .where(
      and(
        eq(schema.appointments.clinicId, clinic.id),
        inArray(schema.appointments.status, ["pendiente", "confirmada", "completada"]),
        gte(schema.appointments.startsAt, new Date(now.getTime() - PAST_DAYS * 86_400_000)),
        lte(schema.appointments.startsAt, new Date(now.getTime() + FUTURE_DAYS * 86_400_000)),
      ),
    )
    .orderBy(asc(schema.appointments.startsAt));

  const events: IcsEvent[] = rows.map(({ appointment: a, serviceName, patientName }) => {
    const service = serviceName ?? t.appointment;
    const who = clinic.calendarShowNames ? patientName : t.appointment;
    const parts = [a.overbooked ? t.overbook : null, who, service !== who ? service : null].filter(Boolean);
    return {
      uid: `${a.id}@citeame`,
      start: a.startsAt,
      end: a.endsAt,
      summary: parts.join(" · ") + (a.status === "pendiente" ? ` (${t.pending})` : ""),
      description: t.description(`${appUrl()}/panel/agenda`),
      status: a.status === "pendiente" ? "TENTATIVE" : "CONFIRMED",
      updated: a.createdAt,
    };
  });

  return buildCalendar({ name: t.name(clinic.doctorName), events, now, refreshMinutes: 30 });
}

/** Una sola cita, para que el paciente la agregue a su calendario (con recordatorios). */
export async function appointmentIcs(token: string, locale: Locale = DEFAULT_LOCALE, now = new Date()): Promise<string | null> {
  const row = await loadByToken(token);
  if (!row) return null;
  const { appointment: a, clinic, service } = row;
  if (a.status !== "pendiente" && a.status !== "confirmada") return null;
  const t = messages[locale].patient.appointment;
  return buildCalendar({
    name: t.calendarTitle(clinic.doctorName),
    now,
    events: [
      {
        uid: `${a.id}@citeame`,
        start: a.startsAt,
        end: a.endsAt,
        summary: t.calendarTitle(clinic.doctorName),
        description: t.calendarDetails(service?.name ?? t.defaultService, manageUrl(token)),
        location: [clinic.name, clinic.address, clinic.city].filter(Boolean).join(", "),
        url: manageUrl(token),
        status: a.status === "pendiente" ? "TENTATIVE" : "CONFIRMED",
        alarms: [1440, 120],
      },
    ],
  });
}
