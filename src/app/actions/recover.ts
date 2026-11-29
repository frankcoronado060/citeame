"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getMessages } from "@/i18n/server";
import { emailConfigured, emailDevFallback, layoutEmail, sendEmail } from "@/lib/email";
import type { FormState } from "@/lib/form";
import { consumeReset, createResetToken } from "@/lib/password-reset";
import { clientIp, takeRateLimit } from "@/lib/rate-limit";
import { appUrl } from "@/lib/tokens";

/**
 * Pide un link para recuperar la contraseña. Siempre responde lo mismo, exista o no la cuenta,
 * para que nadie pueda averiguar qué correos están registrados.
 */
export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const { m } = await getMessages();
  const t = m.email.request;
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!z.email().safeParse(email).success) return { fieldErrors: { email: t.invalidEmail }, values: { email } };
  if (!emailConfigured() && !emailDevFallback()) return { error: t.noEmailService, values: { email } };

  const hour = 60 * 60 * 1000;
  if (!(await takeRateLimit(`recuperar:ip:${await clientIp()}`, 10, hour)) || !(await takeRateLimit(`recuperar:correo:${email}`, 3, hour))) {
    return { error: t.tooMany, values: { email } };
  }

  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (user) {
    const token = await createResetToken(user.id);
    const mail = m.email.resetMail;
    const url = `${appUrl()}/recuperar/${token}`;
    const body = layoutEmail({ hello: mail.hello(user.name), paragraphs: [mail.body], button: { label: mail.button, url }, after: mail.ignore, footer: m.email.footer });
    await sendEmail({ to: user.email, subject: mail.subject, ...body });
  }
  return { ok: true, message: t.sent };
}

/** Guarda la contraseña nueva con el link del correo y manda a ingresar. */
export async function resetPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const { m } = await getMessages();
  const t = m.email.reset;
  const parsed = z
    .object({ token: z.string().min(20).max(100), password: z.string().min(8, t.min), confirm: z.string() })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], message: t.mismatch })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }
  const ok = await consumeReset(parsed.data.token, await bcrypt.hash(parsed.data.password, 10));
  if (!ok) return { error: t.invalid };
  redirect("/ingresar?clave=nueva");
}
