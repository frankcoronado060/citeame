import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { audit } from "@/lib/audit";
import { conflictReason } from "@/lib/availability";
import { notifyClinic } from "@/lib/push";
import { formatLongDate, formatShortDate, formatTime12, localDateStr, localTimeStr } from "@/lib/time";
import { appUrl } from "@/lib/tokens";
import { sendTemplate, templateFor } from "@/lib/whatsapp";

type Clinic = typeof schema.clinics.$inferSelect;
type FreedSlot = { id: string; startsAt: Date; endsAt: Date; serviceId: string | null };

/** Cuántas personas de la lista se avisan por WhatsApp cuando se libera una hora (la primera que reserve se la queda). */
export const WAITLIST_NOTIFY_MAX = 3;

/** Plantilla sugerida para Meta (categoría "Utilidad"), con 4 variables en este orden. */
export const WAITLIST_TEMPLATE_HELP =
  "Hola {{1}}, se liberó una hora con {{2}} el {{3}}. Si la quieres, resérvala aquí antes de que alguien más la tome: {{4}}";

/**
 * Se liberó una hora (cancelación o cambio de fecha): avisa a la lista de espera.
 *  - Al doctor, notificación en el celular con cuántas personas esperan esa hora.
 *  - A los primeros de la lista (hasta 3), WhatsApp con el link de la página para reservarla,
 *    si la plantilla está aprobada en Meta y el paciente autorizó sus datos. Quedan como "avisada".
 * Nunca lanza error: la cancelación ya quedó guardada.
 */
export async function slotFreed(clinic: Clinic, slot: FreedSlot, now = new Date()) {
  try {
    if (slot.startsAt.getTime() <= now.getTime()) return { matches: 0, messaged: 0 };
    // Si otra cita o un bloqueo sigue ocupando esa hora, no hay nada que ofrecer.
    if (await conflictReason(clinic.id, slot.startsAt, slot.endsAt)) return { matches: 0, messaged: 0 };

    const tz = clinic.timezone;
    const date = localDateStr(slot.startsAt, tz);
    const time = localTimeStr(slot.startsAt, tz);
    const part = Number(time.slice(0, 2)) < 12 ? "manana" : "tarde";

    const db = await getDb();
    const entries = await db
      .select({ entry: schema.waitlist, patient: schema.patients })
      .from(schema.waitlist)
      .innerJoin(schema.patients, eq(schema.waitlist.patientId, schema.patients.id))
      .where(and(eq(schema.waitlist.clinicId, clinic.id), eq(schema.waitlist.status, "activa")))
      .orderBy(asc(schema.waitlist.createdAt));
    const matches = entries.filter(
      ({ entry }) =>
        (!entry.preferredDate || entry.preferredDate === date) &&
        (entry.preferredSlot === "cualquiera" || entry.preferredSlot === part) &&
        (!entry.serviceId || !slot.serviceId || entry.serviceId === slot.serviceId),
    );
    if (!matches.length) return { matches: 0, messaged: 0 };

    let messaged = 0;
    const template = templateFor("espera");
    if (template && clinic.whatsappPhoneNumberId) {
      const when = `${formatLongDate(date)} a las ${formatTime12(time)}`;
      const link = `${appUrl()}/${clinic.slug}`;
      for (const { entry, patient } of matches) {
        if (messaged >= WAITLIST_NOTIFY_MAX) break;
        if (!patient.dataConsentAt || !patient.phone) continue;
        const firstName = patient.name.trim().split(/\s+/)[0] ?? "";
        const id = await sendTemplate(clinic.whatsappPhoneNumberId, patient.phone, template.name, template.language, [firstName, clinic.doctorName, when, link]);
        if (!id) continue;
        messaged++;
        await db.update(schema.waitlist).set({ status: "avisada", notifiedAt: now }).where(eq(schema.waitlist.id, entry.id));
        await audit({ clinicId: clinic.id, actor: { type: "sistema" }, action: "espera.avisar", module: "automatico", resource: { type: "lista_espera", id: entry.id }, detail: { canal: "whatsapp", hora: slot.startsAt } });
      }
    }

    await notifyClinic(clinic.id, {
      title: "Se liberó una hora",
      body:
        `${formatShortDate(date)} a las ${formatTime12(time)} · ${matches.length} en lista de espera` +
        (messaged ? `. Les avisamos por WhatsApp a ${messaged}.` : ". Ofrécela desde la lista de espera."),
      url: "/panel/espera",
      tag: `hora-libre-${slot.id}`,
    });
    return { matches: matches.length, messaged };
  } catch (err) {
    console.error("[lista de espera] no se pudo avisar", err);
    return { matches: 0, messaged: 0 };
  }
}

