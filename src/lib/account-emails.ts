import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isLocale } from "@/i18n/config";
import { messages } from "@/i18n/messages";
import { layoutEmail, sendEmail } from "./email";
import { formatShortDate, localDateStr } from "./time";
import { appUrl } from "./tokens";

/** Dueño del consultorio con su idioma preferido (para escribirle en su idioma). */
async function owner(clinicId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ name: schema.users.name, email: schema.users.email, locale: schema.users.locale, timezone: schema.clinics.timezone })
    .from(schema.users)
    .innerJoin(schema.clinics, eq(schema.clinics.id, schema.users.clinicId))
    .where(and(eq(schema.users.clinicId, clinicId), eq(schema.users.role, "owner")))
    .limit(1);
  if (!row) return null;
  return { ...row, locale: isLocale(row.locale) ? row.locale : "es" };
}

/** "Tu cuenta está activa hasta el …": cuando se aprueba un pago. Nunca lanza error. */
export async function sendActivatedEmail(clinicId: string, paidUntil: Date) {
  try {
    const o = await owner(clinicId);
    if (!o) return;
    const m = messages[o.locale].email;
    const until = formatShortDate(localDateStr(paidUntil, o.timezone), o.locale);
    const body = layoutEmail({ hello: m.activatedMail.hello(o.name), paragraphs: [m.activatedMail.body(until)], button: { label: m.activatedMail.button, url: `${appUrl()}/panel` }, footer: m.footer });
    await sendEmail({ to: o.email, subject: m.activatedMail.subject, ...body });
  } catch (err) {
    console.error("[correo] activación", err);
  }
}

/** Bienvenida al crear la cuenta (en el idioma en que se registró). Nunca lanza error. */
export async function sendWelcomeEmail(clinicId: string) {
  try {
    const o = await owner(clinicId);
    if (!o) return;
    const m = messages[o.locale].email;
    const body = layoutEmail({ hello: m.welcomeMail.hello(o.name), paragraphs: [m.welcomeMail.body], button: { label: m.welcomeMail.button, url: `${appUrl()}/activar` }, footer: m.footer });
    await sendEmail({ to: o.email, subject: m.welcomeMail.subject, ...body });
  } catch (err) {
    console.error("[correo] bienvenida", err);
  }
}
