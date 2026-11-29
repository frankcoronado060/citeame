import "server-only";
import { and, eq, gt, inArray, isNull, lt, ne } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { ACTIVE_APPOINTMENT_STATUSES, type Clinic } from "@/db/schema";
import { addDays, localDateStr, minutesToTime, timeToMinutes, weekdayOf, zonedToUtc } from "./time";

const SLOT_STEP_MIN = 15;

type Busy = { start: number; end: number };

function overlaps(aStart: number, aEnd: number, b: Busy) {
  return aStart < b.end && b.start < aEnd;
}

/**
 * Horas libres ("HH:MM", hora local del consultorio) para un servicio en un día.
 * Tiene en cuenta horario de atención, citas no canceladas, días bloqueados y la
 * anticipación mínima. La misma función la usarán la página pública y la recepcionista IA.
 */
export async function getAvailableSlots(
  clinic: Pick<Clinic, "id" | "timezone" | "minNoticeMinutes">,
  dateStr: string,
  durationMin: number,
  now: Date = new Date(),
): Promise<string[]> {
  const db = await getDb();
  const tz = clinic.timezone;
  const weekday = weekdayOf(dateStr);

  const hours = await db
    .select()
    .from(schema.workingHours)
    .where(and(eq(schema.workingHours.clinicId, clinic.id), eq(schema.workingHours.weekday, weekday)));
  if (hours.length === 0) return [];

  const dayStart = zonedToUtc(dateStr, "00:00", tz);
  const dayEnd = zonedToUtc(addDays(dateStr, 1), "00:00", tz);

  const [appts, offs, holds] = await Promise.all([
    db
      .select({ startsAt: schema.appointments.startsAt, endsAt: schema.appointments.endsAt })
      .from(schema.appointments)
      .where(
        and(
          eq(schema.appointments.clinicId, clinic.id),
          inArray(schema.appointments.status, [...ACTIVE_APPOINTMENT_STATUSES]),
          lt(schema.appointments.startsAt, dayEnd),
          gt(schema.appointments.endsAt, dayStart),
        ),
      ),
    db
      .select({ startsAt: schema.timeOff.startsAt, endsAt: schema.timeOff.endsAt })
      .from(schema.timeOff)
      .where(
        and(
          eq(schema.timeOff.clinicId, clinic.id),
          lt(schema.timeOff.startsAt, dayEnd),
          gt(schema.timeOff.endsAt, dayStart),
        ),
      ),
    activeHolds(clinic.id, dayStart, dayEnd, now),
  ]);

  const busy: Busy[] = [...appts, ...offs, ...holds].map((b) => ({ start: b.startsAt.getTime(), end: b.endsAt.getTime() }));
  const earliest = now.getTime() + clinic.minNoticeMinutes * 60_000;
  const slots = new Set<string>();

  for (const block of hours) {
    const from = timeToMinutes(block.start);
    const to = timeToMinutes(block.end);
    for (let m = from; m + durationMin <= to; m += SLOT_STEP_MIN) {
      const start = zonedToUtc(dateStr, minutesToTime(m), tz).getTime();
      const end = start + durationMin * 60_000;
      if (start < earliest) continue;
      if (busy.some((b) => overlaps(start, end, b))) continue;
      slots.add(minutesToTime(m));
    }
  }

  return [...slots].sort();
}

/** Horarios apartados que todavía no vencen (y no se convirtieron en cita). */
async function activeHolds(clinicId: string, from: Date, to: Date, now: Date) {
  const db = await getDb();
  return db
    .select({ startsAt: schema.slotHolds.startsAt, endsAt: schema.slotHolds.endsAt })
    .from(schema.slotHolds)
    .where(
      and(
        eq(schema.slotHolds.clinicId, clinicId),
        isNull(schema.slotHolds.appointmentId),
        gt(schema.slotHolds.expiresAt, now),
        lt(schema.slotHolds.startsAt, to),
        gt(schema.slotHolds.endsAt, from),
      ),
    );
}

/** Revisa si un rango choca con otra cita activa, un bloqueo o un horario apartado. */
export async function hasConflict(clinicId: string, startsAt: Date, endsAt: Date, ignoreAppointmentId?: string) {
  return (await conflictReason(clinicId, startsAt, endsAt, ignoreAppointmentId)) !== null;
}

/**
 * Con qué choca un rango: otra cita activa ("cita"), un día bloqueado o un horario apartado ("bloqueo"), o nada.
 * Solo un choque con otra cita se puede agendar como sobrecupo (desde el panel).
 */
export async function conflictReason(clinicId: string, startsAt: Date, endsAt: Date, ignoreAppointmentId?: string): Promise<"cita" | "bloqueo" | null> {
  const db = await getDb();
  if ((await activeHolds(clinicId, startsAt, endsAt, new Date())).length) return "bloqueo";
  const conds = [
    eq(schema.appointments.clinicId, clinicId),
    inArray(schema.appointments.status, [...ACTIVE_APPOINTMENT_STATUSES]),
    lt(schema.appointments.startsAt, endsAt),
    gt(schema.appointments.endsAt, startsAt),
  ];
  if (ignoreAppointmentId) conds.push(ne(schema.appointments.id, ignoreAppointmentId));
  const [appt] = await db.select({ id: schema.appointments.id }).from(schema.appointments).where(and(...conds)).limit(1);
  const [off] = await db
    .select({ id: schema.timeOff.id })
    .from(schema.timeOff)
    .where(and(eq(schema.timeOff.clinicId, clinicId), lt(schema.timeOff.startsAt, endsAt), gt(schema.timeOff.endsAt, startsAt)))
    .limit(1);
  if (off) return "bloqueo";
  return appt ? "cita" : null;
}

/**
 * ¿Se puede agendar ese día y hora? Revisa horario de atención, anticipación mínima y choques.
 * `ignoreAppointmentId` sirve para cambiar una cita sin que choque consigo misma.
 */
export async function isBookable(
  clinic: Pick<Clinic, "id" | "timezone" | "minNoticeMinutes">,
  dateStr: string,
  timeStr: string,
  durationMin: number,
  ignoreAppointmentId?: string,
  now: Date = new Date(),
): Promise<{ ok: true; startsAt: Date; endsAt: Date } | { ok: false; reason: string }> {
  const db = await getDb();
  const hours = await db
    .select()
    .from(schema.workingHours)
    .where(and(eq(schema.workingHours.clinicId, clinic.id), eq(schema.workingHours.weekday, weekdayOf(dateStr))));
  const start = timeToMinutes(timeStr);
  const inHours = hours.some((h) => start >= timeToMinutes(h.start) && start + durationMin <= timeToMinutes(h.end));
  if (!inHours) return { ok: false, reason: "FUERA_DE_HORARIO" };
  const startsAt = zonedToUtc(dateStr, timeStr, clinic.timezone);
  const endsAt = new Date(startsAt.getTime() + durationMin * 60_000);
  if (startsAt.getTime() < now.getTime() + clinic.minNoticeMinutes * 60_000) return { ok: false, reason: "MUY_PRONTO" };
  if (await hasConflict(clinic.id, startsAt, endsAt, ignoreAppointmentId)) return { ok: false, reason: "OCUPADO" };
  return { ok: true, startsAt, endsAt };
}

/** Próximos días (hasta `days`) que tienen al menos un horario libre. */
export async function nextOpenDates(
  clinic: Pick<Clinic, "id" | "timezone" | "minNoticeMinutes">,
  durationMin: number,
  days = 21,
  now: Date = new Date(),
) {
  const today = localDateStr(now, clinic.timezone);
  const result: { date: string; slots: string[] }[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const slots = await getAvailableSlots(clinic, date, durationMin, now);
    if (slots.length) result.push({ date, slots });
  }
  return result;
}

/**
 * ¿El error vino de la regla de la base que impide dos citas a la misma hora
 * (`appointments_sin_choques`)? Pasa cuando dos personas toman el mismo espacio al mismo tiempo.
 */
export function isSlotClash(err: unknown): boolean {
  for (let e: unknown = err, i = 0; e && i < 5; e = (e as { cause?: unknown }).cause, i++) {
    const code = (e as { code?: unknown }).code;
    if (code === "23P01") return true;
  }
  return false;
}
