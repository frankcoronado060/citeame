import "server-only";
import { and, asc, eq, gte, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { ACTIVE_APPOINTMENT_STATUSES } from "@/db/schema";
import { isClinicActive } from "@/lib/access";
import { audit } from "@/lib/audit";
import { emailConfigured, sendEmail } from "@/lib/email";
import { formatLongDate, formatTime12, localDateStr, localTimeStr } from "@/lib/time";
import { manageUrl } from "@/lib/tokens";
import { sendTemplate, templateFor } from "@/lib/whatsapp";

/**
 * Recordatorio automático antes de cada cita.
 *
 * Lo corre una tarea programada (ver /api/cron/recordatorios). Busca las citas activas que empiezan
 * entre 1 y 26 horas después y que todavía no tienen recordatorio. Canal, en orden:
 *   1. WhatsApp, con la plantilla aprobada en Meta (WHATSAPP_TEMPLATE_RECORDATORIO) y el número del consultorio.
 *   2. Correo, si el paciente dejó correo y Resend está configurado.
 * Solo a pacientes que autorizaron el uso de sus datos (Ley 1581). Si no hay canal, no se marca:
 * así, cuando se conecte WhatsApp, las citas que sigan dentro de la ventana sí reciben el suyo.
 */
export const REMINDER_WINDOW = { fromHours: 1, toHours: 26 };

export type ReminderResult = { revisadas: number; whatsapp: number; correo: number; sinCanal: number };

/** Plantilla sugerida para Meta (categoría "Utilidad"), con 4 variables en este orden. */
export const REMINDER_TEMPLATE_HELP =
  "Hola {{1}}, te recordamos tu cita con {{2}} el {{3}}. Si necesitas cambiarla o cancelarla, entra aquí: {{4}}";

export async function sendDueReminders(now = new Date()): Promise<ReminderResult> {
  const db = await getDb();
  const from = new Date(now.getTime() + REMINDER_WINDOW.fromHours * 3_600_000);
  const to = new Date(now.getTime() + REMINDER_WINDOW.toHours * 3_600_000);
  const rows = await db
    .select({ appointment: schema.appointments, patient: schema.patients, clinic: schema.clinics, serviceName: schema.services.name })
    .from(schema.appointments)
    .innerJoin(schema.patients, eq(schema.appointments.patientId, schema.patients.id))
    .innerJoin(schema.clinics, eq(schema.appointments.clinicId, schema.clinics.id))
    .leftJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
    .where(
      and(
        inArray(schema.appointments.status, [...ACTIVE_APPOINTMENT_STATUSES]),
        gte(schema.appointments.startsAt, from),
        lte(schema.appointments.startsAt, to),
        isNull(schema.appointments.reminderSentAt),
        isNotNull(schema.patients.dataConsentAt),
      ),
    )
    .orderBy(asc(schema.appointments.startsAt))
    .limit(500);

  const result: ReminderResult = { revisadas: rows.length, whatsapp: 0, correo: 0, sinCanal: 0 };
  const template = templateFor("recordatorio");

  for (const { appointment: a, patient, clinic, serviceName } of rows) {
    if (!isClinicActive(clinic, now)) {
      result.sinCanal++;
      continue;
    }
    const tz = clinic.timezone;
    const when = `${formatLongDate(localDateStr(a.startsAt, tz))} a las ${formatTime12(localTimeStr(a.startsAt, tz))}`;
    const link = a.manageToken ? manageUrl(a.manageToken) : "";
    const firstName = patient.name.trim().split(/\s+/)[0] ?? "";

    let channel: "whatsapp" | "correo" | null = null;
    if (template && clinic.whatsappPhoneNumberId && patient.phone) {
      const id = await sendTemplate(clinic.whatsappPhoneNumberId, patient.phone, template.name, template.language, [firstName, clinic.doctorName, when, link || clinic.doctorName]);
      if (id) channel = "whatsapp";
    }
    if (!channel && patient.email && emailConfigured()) {
      const service = serviceName ?? "Consulta";
      const ok = await sendEmail({
        to: patient.email,
        subject: `Recordatorio: tu cita con ${clinic.doctorName}`,
        text: `Hola ${firstName},\n\nTe recordamos tu cita de ${service} con ${clinic.doctorName} el ${when}.${clinic.address ? `\nDirección: ${clinic.address}${clinic.city ? `, ${clinic.city}` : ""}` : ""}${link ? `\n\nSi necesitas cambiarla o cancelarla: ${link}` : ""}\n\nCitéame`,
        html: `<p>Hola ${escapeHtml(firstName)},</p><p>Te recordamos tu cita de <strong>${escapeHtml(service)}</strong> con ${escapeHtml(clinic.doctorName)} el <strong>${escapeHtml(when)}</strong>.</p>${clinic.address ? `<p>Dirección: ${escapeHtml(clinic.address)}${clinic.city ? `, ${escapeHtml(clinic.city)}` : ""}</p>` : ""}${link ? `<p><a href="${link}">Cambiar o cancelar la cita</a></p>` : ""}<p>Citéame</p>`,
      });
      if (ok) channel = "correo";
    }

    if (!channel) {
      result.sinCanal++;
      continue;
    }
    await db.update(schema.appointments).set({ reminderSentAt: now }).where(eq(schema.appointments.id, a.id));
    await audit({ clinicId: clinic.id, actor: { type: "sistema" }, action: "cita.recordatorio", module: "automatico", resource: { type: "cita", id: a.id }, detail: { canal: channel } });
    result[channel]++;
  }
  return result;
}

/** ¿Este consultorio ya puede mandar recordatorios por WhatsApp? (para no prometer lo que no pasa). */
export function whatsappRemindersOn(clinic: { whatsappPhoneNumberId: string | null }) {
  return Boolean(templateFor("recordatorio") && clinic.whatsappPhoneNumberId);
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
