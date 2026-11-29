"use server";

import { and, count, eq, gte, notInArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { notifyClinic, shortName } from "@/lib/push";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { newManageToken } from "@/lib/tokens";
import { DATA_CONSENT_VERSION, REFERRALS } from "@/db/schema";
import { getMessages } from "@/i18n/server";
import type { Messages } from "@/i18n/messages";
import { isClinicActive } from "@/lib/access";
import { getAvailableSlots, hasConflict, isSlotClash } from "@/lib/availability";
import { audit } from "@/lib/audit";
import { normalizePhone } from "@/lib/format";
import { clientIp, takeRateLimit } from "@/lib/rate-limit";
import { formatShortDate, formatTime12, isValidDateStr, isValidTimeStr, zonedToUtc } from "@/lib/time";

const MAX_BOOKINGS_PER_IP_HOUR = 6;
const MAX_UPCOMING_PER_PHONE = 3;

/** Citas futuras no canceladas de un celular en un consultorio. */
async function upcomingByPhone(clinicId: string, phone: string) {
  const db = await getDb();
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.appointments)
    .innerJoin(schema.patients, eq(schema.patients.id, schema.appointments.patientId))
    .where(
      and(
        eq(schema.appointments.clinicId, clinicId),
        eq(schema.patients.phone, phone),
        gte(schema.appointments.startsAt, new Date()),
        notInArray(schema.appointments.status, ["cancelada", "no_asistio"]),
      ),
    );
  return n;
}

async function loadBookable(slug: string, serviceId: string) {
  const db = await getDb();
  const [clinic] = await db.select().from(schema.clinics).where(eq(schema.clinics.slug, slug)).limit(1);
  if (!clinic || !clinic.pagePublished || !isClinicActive(clinic)) return null;
  const [service] = await db
    .select()
    .from(schema.services)
    .where(and(eq(schema.services.id, serviceId), eq(schema.services.clinicId, clinic.id), eq(schema.services.active, true)))
    .limit(1);
  if (!service) return null;
  return { clinic, service };
}

/** Horas libres para la página pública (la llama el componente de reserva). */
export async function fetchSlots(slug: string, serviceId: string, date: string): Promise<string[]> {
  if (!isValidDateStr(date)) return [];
  const found = await loadBookable(slug, serviceId);
  if (!found) return [];
  return getAvailableSlots(found.clinic, date, found.service.durationMin);
}

/** Validación de la reserva, con los mensajes en el idioma de la visita. */
function bookingSchema(m: Messages) {
  const e = m.patient.errors;
  return z.object({
    slug: z.string().min(1),
    serviceId: z.string().min(1),
    date: z.string().refine(isValidDateStr),
    time: z.string().refine(isValidTimeStr),
    name: z.string().trim().min(3, e.name).max(100),
    phone: z
      .string()
      .trim()
      .transform(normalizePhone)
      .refine((p) => p.length >= 10 && p.length <= 15, e.phone),
    referral: z.enum(REFERRALS).catch("otro"),
    consent: z.literal("on", { error: e.consent }),
  });
}

export type BookingResult =
  | { ok: true; date: string; time: string; serviceName: string; manageToken: string }
  | { ok: false; error: string; field?: string; slotTaken?: boolean };

export async function bookAppointment(input: Record<string, string>): Promise<BookingResult> {
  const { m } = await getMessages();
  const e = m.patient.errors;
  const parsed = bookingSchema(m).safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue?.message ?? e.checkData, field: String(issue?.path[0] ?? "") };
  }
  const v = parsed.data;
  // Campo trampa lleno = robot. Se responde con un error genérico para no darle pistas.
  if (input.website) return { ok: false, error: e.genericFail };
  const found = await loadBookable(v.slug, v.serviceId);
  if (!found) return { ok: false, error: e.notAccepting };
  const { clinic, service } = found;

  // Contra reservas falsas: máximo 6 reservas por hora desde una misma conexión…
  if (!(await takeRateLimit(`reserva:ip:${await clientIp()}`, MAX_BOOKINGS_PER_IP_HOUR, 60 * 60 * 1000))) {
    return { ok: false, error: e.tooMany };
  }
  // …y máximo 3 citas próximas por celular en el mismo consultorio.
  if ((await upcomingByPhone(clinic.id, v.phone)) >= MAX_UPCOMING_PER_PHONE) {
    return {
      ok: false,
      field: "phone",
      error: e.maxUpcoming(MAX_UPCOMING_PER_PHONE),
    };
  }

  // Se vuelve a calcular la disponibilidad: alguien pudo tomar la hora mientras tanto.
  const slots = await getAvailableSlots(clinic, v.date, service.durationMin);
  if (!slots.includes(v.time)) {
    return { ok: false, error: e.slotTaken, slotTaken: true };
  }
  const startsAt = zonedToUtc(v.date, v.time, clinic.timezone);
  const endsAt = new Date(startsAt.getTime() + service.durationMin * 60_000);

  // Ojo: PGlite tiene una sola conexión, así que no se consulta fuera de `tx` dentro de la transacción.
  if (await hasConflict(clinic.id, startsAt, endsAt)) {
    return { ok: false, error: e.slotTaken, slotTaken: true };
  }

  const db = await getDb();
  const consent = {
    dataConsentAt: new Date(),
    dataConsentSource: "pagina" as const,
    dataConsentVersion: DATA_CONSENT_VERSION,
  };
  const manageToken = newManageToken();
  const result = await db
    .transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: schema.patients.id })
      .from(schema.patients)
      .where(and(eq(schema.patients.clinicId, clinic.id), eq(schema.patients.phone, v.phone)))
      .limit(1);
    let patientId: string;
    if (existing) {
      patientId = existing.id;
      // Se guarda la autorización más reciente (y su versión) cada vez que el paciente la acepta.
      await tx.update(schema.patients).set(consent).where(eq(schema.patients.id, patientId));
    } else {
      patientId = (
        await tx
          .insert(schema.patients)
          .values({ clinicId: clinic.id, name: v.name, phone: v.phone, referral: v.referral, ...consent })
          .returning({ id: schema.patients.id })
      )[0].id;
    }
    const [created] = await tx
      .insert(schema.appointments)
      .values({
        clinicId: clinic.id,
        patientId,
        serviceId: service.id,
        startsAt,
        endsAt,
        status: "pendiente",
        source: "pagina",
        priceCop: service.priceCop,
        manageToken,
      })
      .returning({ id: schema.appointments.id });
    return { patientId, appointmentId: created.id };
  })
    .catch((err) => {
      // Alguien tomó el mismo espacio un instante antes: la base lo impide.
      if (isSlotClash(err)) return null;
      throw err;
    });

  if (!result) {
    await audit({ clinicId: clinic.id, actor: { type: "paciente" }, action: "cita.crear", module: "pagina", ok: false, detail: { startsAt, motivoFallo: "ocupado" } });
    return { ok: false, error: e.slotTaken, slotTaken: true };
  }
  await audit({ clinicId: clinic.id, actor: { type: "paciente", id: result.patientId }, action: "cita.crear", module: "pagina", resource: { type: "cita", id: result.appointmentId }, detail: { startsAt, serviceId: service.id } });
  after(() =>
    notifyClinic(clinic.id, {
      title: "Nueva cita en línea",
      body: `${shortName(v.name)} · ${service.name}, ${formatShortDate(v.date)} a las ${formatTime12(v.time)}`,
      url: "/panel/agenda",
    }),
  );
  revalidatePath("/panel", "layout");
  return { ok: true, date: v.date, time: v.time, serviceName: service.name, manageToken };
}
