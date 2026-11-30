"use server";

import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getMessages } from "@/i18n/server";
import type { Messages } from "@/i18n/messages";
import { newManageToken } from "@/lib/tokens";
import { APPOINTMENT_STATUSES, DATA_CONSENT_VERSION, REFERRALS } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { slotFreed } from "@/lib/waitlist-notify";
import { can } from "@/lib/permissions";
import { createSession } from "@/lib/session";
import { conflictReason, hasConflict, isSlotClash } from "@/lib/availability";
import { RESERVED_SLUGS, normalizePhone, slugify } from "@/lib/format";
import { type FormState, allValues, formValues, zodFieldErrors } from "@/lib/form";
import { addDays, isValidDateStr, isValidTimeStr, timeToMinutes, zonedToUtc } from "@/lib/time";

function refresh() {
  revalidatePath("/panel", "layout");
}

/** Mensajes de las acciones en el idioma del doctor. */
type A = Messages["settings"]["actions"];

async function actionMessages() {
  const { m } = await getMessages();
  return { m, a: m.settings.actions };
}

/**
 * Paciente creado a mano: el doctor elige si autorizó en el consultorio o si se le pide por
 * WhatsApp. Sin autorización no se le envían mensajes automáticos (ver docs/fase2-recepcionista-ia.md).
 */
const CONSENT_CHOICES = ["presencial", "whatsapp"] as const;
const consentChoice = (a: A) => z.enum(CONSENT_CHOICES, { error: a.consentChoice });

function consentFields(choice: (typeof CONSENT_CHOICES)[number], userId: string) {
  const now = new Date();
  return choice === "presencial"
    ? {
        dataConsentAt: now,
        dataConsentSource: "presencial" as const,
        dataConsentVersion: DATA_CONSENT_VERSION,
        dataConsentByUserId: userId,
      }
    : { dataConsentRequestedAt: now };
}

/* ───────────── Citas ───────────── */

const appointmentSchema = (a: A) =>
  z
    .object({
      patientId: z.string().optional(),
      newName: z.string().trim().optional(),
      newPhone: z.string().trim().optional(),
      serviceId: z.string().min(1, a.chooseService),
      date: z.string().refine(isValidDateStr, a.invalidDate),
      time: z.string().refine(isValidTimeStr, a.invalidTime),
      notes: z.string().trim().max(500).optional(),
      consent: consentChoice(a).optional(),
    })
    .refine((v) => v.patientId || (v.newName && v.newName.length >= 3 && v.newPhone && v.newPhone.length >= 7), {
      message: a.choosePatientOrNew,
      path: ["patientId"],
    })
    .refine((v) => v.patientId || v.consent, { message: a.consentChoice, path: ["consent"] });

export async function createAppointment(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic, user } = await requireUser();
  const { a } = await actionMessages();
  const values = formValues(formData, ["patientId", "newName", "newPhone", "serviceId", "date", "time", "notes", "consent"]);
  const parsed = appointmentSchema(a).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const v = parsed.data;
  const db = await getDb();

  const [service] = await db
    .select()
    .from(schema.services)
    .where(and(eq(schema.services.id, v.serviceId), eq(schema.services.clinicId, clinic.id)))
    .limit(1);
  if (!service) return { fieldErrors: { serviceId: a.serviceNotFound }, values };

  const startsAt = zonedToUtc(v.date, v.time, clinic.timezone);
  const endsAt = new Date(startsAt.getTime() + service.durationMin * 60_000);
  // Sobrecupo: si ya hay una cita a esa hora, el doctor puede confirmar que quiere agendar encima.
  // Nunca sobre un día bloqueado, y nunca desde la página pública ni desde Ceci.
  const wantsOverbook = formData.get("sobrecupo") === "1";
  const clash = await conflictReason(clinic.id, startsAt, endsAt);
  if (clash === "bloqueo") return { error: a.slotTaken, values };
  if (clash === "cita" && !wantsOverbook) return { error: a.overbookAsk, values: { ...values, askOverbook: "1" } };
  const overbooked = clash === "cita";

  let patientId = v.patientId;
  if (!patientId) {
    const phone = normalizePhone(v.newPhone!);
    const [found] = await db
      .select({ id: schema.patients.id })
      .from(schema.patients)
      .where(and(eq(schema.patients.clinicId, clinic.id), eq(schema.patients.phone, phone)))
      .limit(1);
    patientId =
      found?.id ??
      (
        await db
          .insert(schema.patients)
          .values({ clinicId: clinic.id, name: v.newName!, phone, ...consentFields(v.consent!, user.id) })
          .returning({ id: schema.patients.id })
      )[0].id;
  } else {
    const [own] = await db
      .select({ id: schema.patients.id })
      .from(schema.patients)
      .where(and(eq(schema.patients.id, patientId), eq(schema.patients.clinicId, clinic.id)))
      .limit(1);
    if (!own) return { fieldErrors: { patientId: a.patientNotFound }, values };
  }

  const actor = { type: "usuario" as const, id: user.id };
  try {
    const [created] = await db
      .insert(schema.appointments)
      .values({
        clinicId: clinic.id,
        patientId,
        serviceId: service.id,
        startsAt,
        endsAt,
        status: "confirmada",
        source: "panel",
        notes: v.notes ?? "",
        priceCop: service.priceCop,
        manageToken: newManageToken(),
        overbooked,
      })
      .returning({ id: schema.appointments.id });
    await audit({ clinicId: clinic.id, actor, action: "cita.crear", module: "panel", resource: { type: "cita", id: created.id }, detail: { startsAt, serviceId: service.id, sobrecupo: overbooked } });
  } catch (err) {
    if (isSlotClash(err)) {
      // Alguien tomó el espacio un instante antes: se ofrece el sobrecupo.
      await audit({ clinicId: clinic.id, actor, action: "cita.crear", module: "panel", ok: false, detail: { startsAt, motivoFallo: "ocupado" } });
      return { error: a.overbookAsk, values: { ...values, askOverbook: "1" } };
    }
    throw err;
  }
  refresh();
  return { ok: true, message: a.appointmentCreated };
}

export async function setAppointmentStatus(formData: FormData) {
  const { clinic, user } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!(APPOINTMENT_STATUSES as readonly string[]).includes(status)) return;
  const db = await getDb();
  const action = status === "cancelada" ? "cita.cancelar" : "cita.estado";
  const base = { clinicId: clinic.id, actor: { type: "usuario" as const, id: user.id }, action, module: "panel" as const, resource: { type: "cita", id } };
  try {
    const changed = await db
      .update(schema.appointments)
      .set({ status: status as (typeof APPOINTMENT_STATUSES)[number] })
      .where(and(eq(schema.appointments.id, id), eq(schema.appointments.clinicId, clinic.id)))
      .returning({ id: schema.appointments.id, startsAt: schema.appointments.startsAt, endsAt: schema.appointments.endsAt, serviceId: schema.appointments.serviceId });
    // Un id de otro consultorio no cambia nada; también queda anotado.
    await audit({ ...base, ok: changed.length > 0, detail: { status } });
    if (status === "cancelada" && changed[0]) await slotFreed(clinic, changed[0]);
  } catch (err) {
    // Reactivar una cita cancelada cuyo espacio ya tomó otra persona: queda cancelada.
    if (!isSlotClash(err)) throw err;
    await audit({ ...base, ok: false, detail: { status, motivoFallo: "ocupado" } });
  }
  refresh();
}

/* ───────────── Pacientes ───────────── */

const patientSchema = (a: A) =>
  z.object({
    name: z.string().trim().min(3, a.fullName),
    phone: z.string().trim().min(7, a.validPhone),
    email: z.union([z.literal(""), z.email(a.invalidEmail)]).optional(),
    referral: z.enum(REFERRALS).optional(),
    notes: z.string().trim().max(1000).optional(),
    consent: consentChoice(a),
  });

export async function createPatient(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic, user } = await requireUser();
  const { a } = await actionMessages();
  const values = formValues(formData, ["name", "phone", "email", "referral", "notes", "consent"]);
  const parsed = patientSchema(a).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const db = await getDb();
  const phone = normalizePhone(parsed.data.phone);
  const [dup] = await db
    .select({ id: schema.patients.id })
    .from(schema.patients)
    .where(and(eq(schema.patients.clinicId, clinic.id), eq(schema.patients.phone, phone)))
    .limit(1);
  if (dup) return { fieldErrors: { phone: a.duplicatePatient }, values };
  const [createdPatient] = await db
    .insert(schema.patients)
    .values({
      clinicId: clinic.id,
      name: parsed.data.name,
      phone,
      email: parsed.data.email ?? "",
      referral: parsed.data.referral ?? "otro",
      notes: parsed.data.notes ?? "",
      ...consentFields(parsed.data.consent, user.id),
    })
    .returning({ id: schema.patients.id });
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "paciente.crear", module: "panel", resource: { type: "paciente", id: createdPatient.id }, detail: { autorizacion: parsed.data.consent } });
  refresh();
  return { ok: true, message: a.patientSaved };
}

/* ───────────── Ajustes del consultorio ───────────── */

const clinicSchema = (a: A) =>
  z.object({
    name: z.string().trim().min(2, a.required),
    doctorName: z.string().trim().min(3, a.required),
    specialty: z.string().trim().min(2, a.required),
    city: z.string().trim().max(80),
    address: z.string().trim().max(200),
    phone: z.string().trim().max(30),
    whatsapp: z.string().trim().max(30),
  });

export async function updateClinic(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic } = await requireUser();
  const { a } = await actionMessages();
  const parsed = clinicSchema(a).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: allValues(formData) };
  const db = await getDb();
  await db
    .update(schema.clinics)
    .set({ ...parsed.data, whatsapp: parsed.data.whatsapp ? normalizePhone(parsed.data.whatsapp) : "" })
    .where(eq(schema.clinics.id, clinic.id));
  refresh();
  return { ok: true, message: a.dataSaved };
}

const pageSchema = (a: A) =>
  z.object({
    slug: z
      .string()
      .trim()
      .min(3, a.minChars)
      .transform((s) => slugify(s))
      .refine((s) => s.length >= 3 && !RESERVED_SLUGS.has(s), a.slugUnavailable),
    headline: z.string().trim().max(140),
    bio: z.string().trim().max(1500),
    // Foto subida (se reduce en el navegador a ~480 px) o un link https.
    photoUrl: z.union([
      z.literal(""),
      z
        .string()
        .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, a.invalidImage)
        .max(400_000, a.photoTooHeavy),
      z.url(a.invalidImageUrl),
    ]),
    instagram: z.string().trim().max(60),
    tiktok: z.string().trim().max(60),
    pagePublished: z.string().optional(),
  });

export async function updatePage(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic } = await requireUser();
  const { a } = await actionMessages();
  const parsed = pageSchema(a).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: allValues(formData) };
  const db = await getDb();
  const { slug, pagePublished, ...rest } = parsed.data;
  if (slug !== clinic.slug) {
    const [taken] = await db.select({ id: schema.clinics.id }).from(schema.clinics).where(eq(schema.clinics.slug, slug)).limit(1);
    if (taken) return { fieldErrors: { slug: a.slugTaken }, values: allValues(formData) };
  }
  await db
    .update(schema.clinics)
    .set({
      ...rest,
      slug,
      instagram: rest.instagram.replace(/^@/, ""),
      tiktok: rest.tiktok.replace(/^@/, ""),
      pagePublished: pagePublished === "on",
    })
    .where(eq(schema.clinics.id, clinic.id));
  refresh();
  revalidatePath(`/${slug}`);
  return { ok: true, message: a.pageUpdated };
}

const assistantSchema = (a: A) =>
  z.object({
    assistantName: z.string().trim().min(2, a.required).max(30),
    assistantNotes: z.string().trim().max(2000),
    minNoticeMinutes: z.coerce.number().int().min(0).max(7 * 24 * 60),
    assistantEnabled: z.string().optional(),
    whatsappPhoneNumberId: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d{6,20}$/.test(v), a.phoneIdFormat),
  });

export async function updateAssistant(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic } = await requireUser();
  const { a } = await actionMessages();
  const parsed = assistantSchema(a).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: allValues(formData) };
  const db = await getDb();
  const { assistantEnabled, whatsappPhoneNumberId, ...rest } = parsed.data;
  if (whatsappPhoneNumberId && whatsappPhoneNumberId !== clinic.whatsappPhoneNumberId) {
    const [taken] = await db
      .select({ id: schema.clinics.id })
      .from(schema.clinics)
      .where(eq(schema.clinics.whatsappPhoneNumberId, whatsappPhoneNumberId))
      .limit(1);
    if (taken) return { fieldErrors: { whatsappPhoneNumberId: a.phoneIdTaken }, values: allValues(formData) };
  }
  await db
    .update(schema.clinics)
    .set({ ...rest, assistantEnabled: assistantEnabled === "on", whatsappPhoneNumberId: whatsappPhoneNumberId || null })
    .where(eq(schema.clinics.id, clinic.id));
  refresh();
  return { ok: true, message: a.assistantUpdated };
}

/* ───────────── Horarios ───────────── */

export async function saveHours(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic, user } = await requireUser();
  const { a } = await actionMessages();
  const rows: { clinicId: string; weekday: number; start: string; end: string }[] = [];
  for (let d = 0; d < 7; d++) {
    if (formData.get(`on_${d}`) !== "on") continue;
    for (const block of ["a", "b"]) {
      const start = String(formData.get(`${block}_start_${d}`) ?? "");
      const end = String(formData.get(`${block}_end_${d}`) ?? "");
      if (!start && !end) continue;
      if (!isValidTimeStr(start) || !isValidTimeStr(end) || timeToMinutes(end) <= timeToMinutes(start)) {
        return { error: a.hoursInvalid, values: allValues(formData) };
      }
      rows.push({ clinicId: clinic.id, weekday: d, start, end });
    }
  }
  const db = await getDb();
  await db.transaction(async (tx) => {
    await tx.delete(schema.workingHours).where(eq(schema.workingHours.clinicId, clinic.id));
    if (rows.length) await tx.insert(schema.workingHours).values(rows);
  });
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "horario.cambiar", module: "panel", resource: { type: "horario" }, detail: { bloques: rows.map((r) => `${r.weekday} ${r.start}-${r.end}`) } });
  refresh();
  return { ok: true, message: a.hoursSaved };
}

/* ───────────── Servicios ───────────── */

const serviceSchema = (a: A) =>
  z.object({
    name: z.string().trim().min(2, a.nameRequired),
    durationMin: z.coerce.number().int().min(5, a.minDuration).max(480),
    priceCop: z.coerce.number().int().min(0).max(100_000_000),
  });

export async function addService(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic } = await requireUser();
  const { a } = await actionMessages();
  const values = formValues(formData, ["name", "durationMin", "priceCop"]);
  const parsed = serviceSchema(a).safeParse({
    ...Object.fromEntries(formData),
    priceCop: String(formData.get("priceCop") ?? "0").replace(/\D/g, "") || "0",
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const db = await getDb();
  await db.insert(schema.services).values({ clinicId: clinic.id, ...parsed.data });
  refresh();
  return { ok: true, message: a.serviceAdded };
}

export async function toggleService(formData: FormData) {
  const { clinic } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "1";
  const db = await getDb();
  await db
    .update(schema.services)
    .set({ active })
    .where(and(eq(schema.services.id, id), eq(schema.services.clinicId, clinic.id)));
  refresh();
}

/* ───────────── Preguntas frecuentes ───────────── */

const faqSchema = (a: A) =>
  z.object({
    question: z.string().trim().min(5, a.questionRequired),
    answer: z.string().trim().min(2, a.answerRequired),
  });

export async function addFaq(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic } = await requireUser();
  const { a } = await actionMessages();
  const values = formValues(formData, ["question", "answer"]);
  const parsed = faqSchema(a).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const db = await getDb();
  await db.insert(schema.faqs).values({ clinicId: clinic.id, ...parsed.data });
  refresh();
  return { ok: true, message: a.faqAdded };
}

export async function deleteFaq(formData: FormData) {
  const { clinic } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const db = await getDb();
  await db.delete(schema.faqs).where(and(eq(schema.faqs.id, id), eq(schema.faqs.clinicId, clinic.id)));
  refresh();
}

/* ───────────── Días bloqueados ───────────── */

const timeOffSchema = (a: A) =>
  z
    .object({
      from: z.string().refine(isValidDateStr, a.invalidDate),
      to: z.string().refine(isValidDateStr, a.invalidDate),
      reason: z.string().trim().max(120).optional(),
    })
    .refine((v) => v.to >= v.from, { message: a.endDateAfter, path: ["to"] });

export async function addTimeOff(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic, user } = await requireUser();
  const { a } = await actionMessages();
  const values = formValues(formData, ["from", "to", "reason"]);
  const parsed = timeOffSchema(a).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const db = await getDb();
  await db.insert(schema.timeOff).values({
    clinicId: clinic.id,
    startsAt: zonedToUtc(parsed.data.from, "00:00", clinic.timezone),
    endsAt: zonedToUtc(addDays(parsed.data.to, 1), "00:00", clinic.timezone),
    reason: parsed.data.reason ?? "",
  });
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "bloqueo.crear", module: "panel", resource: { type: "bloqueo" }, detail: { desde: parsed.data.from, hasta: parsed.data.to } });
  refresh();
  return { ok: true, message: a.timeOffAdded };
}

export async function deleteTimeOff(formData: FormData) {
  const { clinic, user } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const db = await getDb();
  const gone = await db
    .delete(schema.timeOff)
    .where(and(eq(schema.timeOff.id, id), eq(schema.timeOff.clinicId, clinic.id)))
    .returning({ id: schema.timeOff.id });
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "bloqueo.borrar", module: "panel", resource: { type: "bloqueo", id }, ok: gone.length > 0 });
  refresh();
}

/* ───────────── Cuenta del usuario ───────────── */

const myPasswordSchema = (a: A) =>
  z
    .object({
      current: z.string().min(1, a.currentPasswordRequired),
      next: z.string().min(8, a.min8),
      confirm: z.string(),
    })
    .refine((v) => v.next === v.confirm, { message: a.passwordsMismatch, path: ["confirm"] });

/** Cambia la contraseña y cierra las sesiones abiertas en otros dispositivos. */
export async function changeMyPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, clinic } = await requireUser();
  const { a } = await actionMessages();
  const parsed = myPasswordSchema(a).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  if (!(await bcrypt.compare(parsed.data.current, user.passwordHash))) return { fieldErrors: { current: a.wrongPassword } };
  const db = await getDb();
  const sessionVersion = user.sessionVersion + 1;
  await db
    .update(schema.users)
    .set({ passwordHash: await bcrypt.hash(parsed.data.next, 10), sessionVersion })
    .where(eq(schema.users.id, user.id));
  await createSession({ userId: user.id, clinicId: clinic.id, sv: sessionVersion });
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "cuenta.cambiar_contrasena", module: "cuenta", resource: { type: "usuario", id: user.id } });
  return { ok: true, message: a.passwordChanged };
}

/* ───────────── Mover una cita ───────────── */

export async function moveAppointment(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic, user } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const values = { date, time };
  const { a } = await actionMessages();
  if (!isValidDateStr(date) || !isValidTimeStr(time)) return { error: a.chooseDateTime, values };
  const db = await getDb();
  const [appt] = await db
    .select()
    .from(schema.appointments)
    .where(and(eq(schema.appointments.id, id), eq(schema.appointments.clinicId, clinic.id)))
    .limit(1);
  if (!appt) return { error: a.appointmentNotFound };
  const startsAt = zonedToUtc(date, time, clinic.timezone);
  const endsAt = new Date(startsAt.getTime() + (appt.endsAt.getTime() - appt.startsAt.getTime()));
  // El doctor puede mover fuera del horario si quiere; solo se evita el choque con otra cita.
  if (await hasConflict(clinic.id, startsAt, endsAt, appt.id)) return { error: a.moveConflict, values };
  try {
    await db
      .update(schema.appointments)
      .set({ startsAt, endsAt, status: appt.status === "cancelada" ? "confirmada" : appt.status })
      .where(eq(schema.appointments.id, appt.id));
  } catch (err) {
    if (isSlotClash(err)) return { error: a.moveConflict, values };
    throw err;
  }
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "cita.reprogramar", module: "panel", resource: { type: "cita", id: appt.id }, detail: { antes: appt.startsAt, despues: startsAt } });
  if (appt.status !== "cancelada") await slotFreed(clinic, appt);
  refresh();
  return { ok: true, message: a.appointmentMoved };
}

/* ───────────── Lista de espera ───────────── */

const waitlistSchema = (a: A) =>
  z.object({
    patientId: z.string().min(1, a.choosePatient),
    serviceId: z.string().optional(),
    preferredDate: z.string().optional(),
    preferredSlot: z.enum(["manana", "tarde", "cualquiera"]).catch("cualquiera"),
    preference: z.string().trim().max(300).optional(),
  });

export async function addToWaitlist(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic } = await requireUser();
  const { a } = await actionMessages();
  const parsed = waitlistSchema(a).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const v = parsed.data;
  const db = await getDb();
  const [own] = await db
    .select({ id: schema.patients.id })
    .from(schema.patients)
    .where(and(eq(schema.patients.id, v.patientId), eq(schema.patients.clinicId, clinic.id)))
    .limit(1);
  if (!own) return { fieldErrors: { patientId: a.patientNotFound } };
  await db.insert(schema.waitlist).values({
    clinicId: clinic.id,
    patientId: v.patientId,
    serviceId: v.serviceId || null,
    preferredDate: v.preferredDate && isValidDateStr(v.preferredDate) ? v.preferredDate : null,
    preferredSlot: v.preferredSlot,
    preference: v.preference ?? "",
  });
  refresh();
  return { ok: true, message: a.addedToWaitlist };
}

/** Llena un espacio con alguien de la lista de espera: la cita cuenta como "plata recuperada". */
export async function scheduleFromWaitlist(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic, user } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const serviceId = String(formData.get("serviceId") ?? "");
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const values = allValues(formData);
  const { a } = await actionMessages();
  if (!isValidDateStr(date) || !isValidTimeStr(time)) return { error: a.chooseDateTime, values };
  const db = await getDb();
  const [entry] = await db
    .select()
    .from(schema.waitlist)
    .where(and(eq(schema.waitlist.id, id), eq(schema.waitlist.clinicId, clinic.id)))
    .limit(1);
  if (!entry || entry.status === "agendada" || entry.status === "retirada") return { error: a.waitlistInactive };
  const [service] = await db
    .select()
    .from(schema.services)
    .where(and(eq(schema.services.id, serviceId || entry.serviceId || ""), eq(schema.services.clinicId, clinic.id)))
    .limit(1);
  if (!service) return { error: a.chooseService, values };
  const startsAt = zonedToUtc(date, time, clinic.timezone);
  const endsAt = new Date(startsAt.getTime() + service.durationMin * 60_000);
  if (await hasConflict(clinic.id, startsAt, endsAt)) return { error: a.slotTakenShort, values };
  try {
    const [created] = await db.insert(schema.appointments).values({
      clinicId: clinic.id,
      patientId: entry.patientId,
      serviceId: service.id,
      startsAt,
      endsAt,
      status: "confirmada",
      source: "panel",
      priceCop: service.priceCop,
      recovered: true,
      manageToken: newManageToken(),
    }).returning({ id: schema.appointments.id });
    await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "cita.crear", module: "panel", resource: { type: "cita", id: created.id }, detail: { startsAt, desde: "lista_espera" } });
  } catch (err) {
    if (isSlotClash(err)) return { error: a.slotTakenShort, values };
    throw err;
  }
  await db.update(schema.waitlist).set({ status: "agendada" }).where(eq(schema.waitlist.id, entry.id));
  refresh();
  return { ok: true, message: a.scheduledFromWaitlist };
}

export async function withdrawFromWaitlist(formData: FormData) {
  const { clinic } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const db = await getDb();
  await db
    .update(schema.waitlist)
    .set({ status: "retirada" })
    .where(and(eq(schema.waitlist.id, id), eq(schema.waitlist.clinicId, clinic.id)));
  refresh();
}

/* ───────────── Equipo (secretaria) ───────────── */

const staffSchema = (a: A) =>
  z.object({
    name: z.string().trim().min(2, a.nameRequired),
    email: z.email(a.invalidEmail).trim().toLowerCase(),
    password: z.string().min(8, a.min8),
  });

/** El doctor crea el usuario de su secretaria (plan Consultorio o Piloto). */
export async function addStaff(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, clinic } = await requireUser();
  const { m, a } = await actionMessages();
  if (!can(user, "equipo.gestionar")) return { error: a.ownerOnlyTeam };
  if (clinic.plan === "pro") return { error: a.staffNeedsPlan(m.common.plans.consultorio.name) };
  const values = formValues(formData, ["name", "email"]);
  const parsed = staffSchema(a).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const db = await getDb();
  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, parsed.data.email)).limit(1);
  if (exists) return { fieldErrors: { email: a.emailTaken }, values };
  await db.insert(schema.users).values({
    clinicId: clinic.id,
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash: await bcrypt.hash(parsed.data.password, 10),
    role: "staff",
  });
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "permiso.agregar_equipo", module: "panel", resource: { type: "usuario" }, detail: { rol: "staff" } });
  refresh();
  return { ok: true, message: a.staffAdded(parsed.data.name) };
}

/** Quita el acceso de un miembro del equipo. No borra citas ni pacientes. */
export async function removeStaff(formData: FormData) {
  const { user, clinic } = await requireUser();
  if (!can(user, "equipo.gestionar")) return;
  const id = String(formData.get("id") ?? "");
  if (id === user.id) return;
  const db = await getDb();
  const removed = await db
    .delete(schema.users)
    .where(and(eq(schema.users.id, id), eq(schema.users.clinicId, clinic.id), eq(schema.users.role, "staff")))
    .returning({ id: schema.users.id });
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "permiso.quitar_equipo", module: "panel", resource: { type: "usuario", id }, ok: removed.length > 0 });
  refresh();
}

/* ───────────── Números autorizados (asistente del doctor) ───────────── */

const contactSchema = (a: A) =>
  z.object({
    name: z.string().trim().min(2, a.nameRequired),
    phone: z.string().trim().min(7, a.phoneRequired),
    role: z.enum(["doctor", "secretaria"]).catch("doctor"),
  });

export async function addContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic, user } = await requireUser();
  const { a } = await actionMessages();
  if (!can(user, "numeros.gestionar")) return { error: a.ownerOnlyContacts };
  const values = formValues(formData, ["name", "phone", "role"]);
  const parsed = contactSchema(a).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const db = await getDb();
  const phone = normalizePhone(parsed.data.phone);
  const [dup] = await db
    .select({ id: schema.clinicContacts.id })
    .from(schema.clinicContacts)
    .where(and(eq(schema.clinicContacts.clinicId, clinic.id), eq(schema.clinicContacts.phone, phone)))
    .limit(1);
  if (dup) return { fieldErrors: { phone: a.contactDuplicate }, values };
  await db.insert(schema.clinicContacts).values({ clinicId: clinic.id, name: parsed.data.name, phone, role: parsed.data.role });
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "permiso.agregar_numero", module: "panel", resource: { type: "numero_autorizado" }, detail: { rol: parsed.data.role } });
  refresh();
  return { ok: true, message: a.contactAdded };
}

export async function removeContact(formData: FormData) {
  const { clinic, user } = await requireUser();
  if (!can(user, "numeros.gestionar")) return;
  const id = String(formData.get("id") ?? "");
  const db = await getDb();
  const gone = await db
    .delete(schema.clinicContacts)
    .where(and(eq(schema.clinicContacts.id, id), eq(schema.clinicContacts.clinicId, clinic.id)))
    .returning({ id: schema.clinicContacts.id });
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "permiso.quitar_numero", module: "panel", resource: { type: "numero_autorizado", id }, ok: gone.length > 0 });
  refresh();
}
