"use server";

import bcrypt from "bcryptjs";
import { eq, like } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { after } from "next/server";
import { getMessages } from "@/i18n/server";
import { sendWelcomeEmail } from "@/lib/account-emails";
import type { Messages } from "@/i18n/messages";
import { RESERVED_SLUGS, slugify } from "@/lib/format";
import { type FormState, formValues, zodFieldErrors } from "@/lib/form";
import { normalizeCode, redeemAccessCode } from "@/lib/access";
import { getCurrentUser, requireAccount } from "@/lib/auth";
import { clearFailures, lockedMinutes, recordFailure } from "@/lib/security";
import { createSession, deleteSession } from "@/lib/session";

type AuthErrors = Messages["auth"]["errors"];

function signupSchema(t: AuthErrors) {
  return z.object({
    doctorName: z.string().trim().min(3, t.doctorName),
    clinicName: z.string().trim().min(2, t.clinicName),
    specialty: z.string().trim().min(2, t.specialty),
    email: z.email(t.email).trim().toLowerCase(),
    password: z.string().min(8, t.passwordMin),
    accessCode: z.string().trim().optional(),
  });
}

/** redeemAccessCode (src/lib/access.ts) devuelve sus errores en español: se traducen aquí. */
function translateRedeemError(error: string, t: AuthErrors) {
  const known: Record<string, string> = {
    "Ese código no existe. Revisa que esté bien escrito.": t.redeemNotFound,
    "Ese código ya se usó.": t.redeemUsed,
    "Ese código ya venció. Pide uno nuevo.": t.redeemExpired,
    "Consultorio no encontrado.": t.redeemNoClinic,
  };
  return known[error] ?? error;
}

async function uniqueSlug(base: string) {
  const db = await getDb();
  const root = slugify(base) || "consultorio";
  const taken = new Set(
    (await db.select({ slug: schema.clinics.slug }).from(schema.clinics).where(like(schema.clinics.slug, `${root}%`))).map(
      (r) => r.slug,
    ),
  );
  if (!taken.has(root) && !RESERVED_SLUGS.has(root)) return root;
  for (let i = 2; ; i++) {
    const candidate = `${root}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
}

export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  const { m, locale } = await getMessages();
  const t = m.auth.errors;
  const values = formValues(formData, ["doctorName", "clinicName", "specialty", "email", "accessCode"]);
  const parsed = signupSchema(t).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };

  const { doctorName, clinicName, specialty, email, password, accessCode } = parsed.data;
  const db = await getDb();

  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (existing) return { fieldErrors: { email: t.emailTaken }, values };

  // El código es opcional; si lo escribe, se revisa antes de crear la cuenta.
  if (accessCode) {
    const [code] = await db.select().from(schema.accessCodes).where(eq(schema.accessCodes.code, normalizeCode(accessCode))).limit(1);
    const invalid =
      !code || code.revoked ? t.codeNotFound : code.usedByClinicId ? t.codeUsed : code.expiresAt && code.expiresAt < new Date() ? t.codeExpired : null;
    if (invalid) return { fieldErrors: { accessCode: invalid }, values };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const slug = await uniqueSlug(doctorName);

  const { userId, clinicId } = await db.transaction(async (tx) => {
    const [clinic] = await tx
      .insert(schema.clinics)
      .values({
        name: clinicName,
        doctorName,
        slug,
        specialty,
        headline: m.auth.seed.headline(specialty),
      })
      .returning({ id: schema.clinics.id });

    const [user] = await tx
      .insert(schema.users)
      .values({ clinicId: clinic.id, name: doctorName, email, passwordHash, role: "owner", locale })
      .returning({ id: schema.users.id });

    // Horario inicial: lunes a viernes 8–12 y 2–6, sábado 8–12. Se cambia en Ajustes.
    const hours = [1, 2, 3, 4, 5].flatMap((weekday) => [
      { clinicId: clinic.id, weekday, start: "08:00", end: "12:00" },
      { clinicId: clinic.id, weekday, start: "14:00", end: "18:00" },
    ]);
    hours.push({ clinicId: clinic.id, weekday: 6, start: "08:00", end: "12:00" });
    await tx.insert(schema.workingHours).values(hours);

    await tx.insert(schema.services).values([
      { clinicId: clinic.id, name: m.auth.seed.firstVisit, durationMin: 40, priceCop: 0 },
      { clinicId: clinic.id, name: m.auth.seed.followUp, durationMin: 20, priceCop: 0 },
    ]);

    return { userId: user.id, clinicId: clinic.id };
  });

  await createSession({ userId, clinicId, sv: 1 });
  after(() => sendWelcomeEmail(clinicId));
  if (accessCode) {
    const redeemed = await redeemAccessCode(clinicId, accessCode);
    if (redeemed.ok) redirect("/panel?bienvenida=1");
  }
  redirect("/activar");
}

/** Pantalla de activación: el doctor escribe el código que le dio Citéame después de pagar. */
export async function activateWithCode(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic } = await requireAccount();
  const { m } = await getMessages();
  const t = m.auth.errors;
  const code = String(formData.get("accessCode") ?? "").trim();
  if (!code) return { fieldErrors: { accessCode: t.codeRequired } };
  const result = await redeemAccessCode(clinic.id, code);
  if (!result.ok) return { fieldErrors: { accessCode: translateRedeemError(result.error, t) }, values: { accessCode: code } };
  redirect("/panel?activada=1");
}

function loginSchema(t: AuthErrors) {
  return z.object({
    email: z.email(t.email).trim().toLowerCase(),
    password: z.string().min(1, t.passwordRequired),
  });
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const { m } = await getMessages();
  const t = m.auth.errors;
  const values = formValues(formData, ["email"]);
  const parsed = loginSchema(t).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };

  const key = `doctor:${parsed.data.email}`;
  const locked = await lockedMinutes(key);
  if (locked) return { error: t.locked(locked), values };
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, parsed.data.email)).limit(1);
  const ok = user ? await bcrypt.compare(parsed.data.password, user.passwordHash) : false;
  if (!user || !ok) {
    await recordFailure(key);
    return { error: t.badCredentials, values };
  }
  await clearFailures(key);

  await createSession({ userId: user.id, clinicId: user.clinicId, sv: user.sessionVersion });
  redirect("/panel");
}

export async function logout() {
  await deleteSession();
  redirect("/ingresar");
}

function newPasswordSchema(t: AuthErrors) {
  return z
    .object({ next: z.string().min(8, t.passwordMin), confirm: z.string() })
    .refine((v) => v.next === v.confirm, { message: t.passwordsMismatch, path: ["confirm"] });
}

/** Después de una contraseña temporal: el doctor elige la suya. */
export async function setNewPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const current = await getCurrentUser();
  if (!current) redirect("/salir");
  const { m } = await getMessages();
  const parsed = newPasswordSchema(m.auth.errors).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const db = await getDb();
  const sessionVersion = current.user.sessionVersion + 1;
  await db
    .update(schema.users)
    .set({ passwordHash: await bcrypt.hash(parsed.data.next, 10), mustChangePassword: false, sessionVersion })
    .where(eq(schema.users.id, current.user.id));
  await createSession({ userId: current.user.id, clinicId: current.clinic.id, sv: sessionVersion });
  redirect("/panel");
}
