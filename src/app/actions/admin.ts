"use server";

import { randomBytes } from "node:crypto";
import { audit } from "@/lib/audit";
import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { PLANS } from "@/db/schema";
import type { Messages } from "@/i18n/messages";
import { getMessages } from "@/i18n/server";
import { extendFrom, generateAccessCode } from "@/lib/access";
import { createAdminSession, deleteAdminSession, requireAdmin } from "@/lib/admin-auth";
import { type FormState, formValues, zodFieldErrors } from "@/lib/form";
import { clearFailures, lockedMinutes, recordFailure, consumeRecoveryCode, verifyTotp } from "@/lib/security";

function loginSchema(m: Messages) {
  return z.object({
    email: z.email(m.admin.actions.invalidEmail).trim().toLowerCase(),
    password: z.string().min(1, m.admin.actions.passwordRequired),
    code: z.string().trim().optional(),
  });
}

export async function adminLogin(_prev: FormState, formData: FormData): Promise<FormState> {
  const { m } = await getMessages();
  const t = m.admin.actions;
  const values = formValues(formData, ["email"]);
  const parsed = loginSchema(m).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const { email, password, code } = parsed.data;
  const key = `admin:${email}`;
  const locked = await lockedMinutes(key);
  if (locked) return { error: m.auth.errors.locked(locked), values };

  const db = await getDb();
  const [admin] = await db.select().from(schema.admins).where(eq(schema.admins.email, email)).limit(1);
  const ok = admin ? await bcrypt.compare(password, admin.passwordHash) : false;
  if (!admin || !ok) {
    await recordFailure(key);
    await audit({ clinicId: null, actor: { type: "admin", id: admin?.id }, action: "admin.ingresar", module: "admin", ok: false, detail: { motivoFallo: "credenciales" } });
    return { error: t.wrongCredentials, values };
  }

  // Segundo paso: código de la app de autenticación o un código de recuperación.
  if (admin.totpEnabled && admin.totpSecret) {
    if (!code) return { values: { ...values, needCode: "1" }, message: t.enterCode };
    let valid = verifyTotp(admin.totpSecret, code);
    if (!valid) {
      const remaining = await consumeRecoveryCode(admin.recoveryCodes, code);
      if (remaining) {
        valid = true;
        await db.update(schema.admins).set({ recoveryCodes: JSON.stringify(remaining) }).where(eq(schema.admins.id, admin.id));
      }
    }
    if (!valid) {
      await recordFailure(key);
      await audit({ clinicId: null, actor: { type: "admin", id: admin.id }, action: "admin.ingresar", module: "admin", ok: false, detail: { motivoFallo: "segundo_paso" } });
      return { fieldErrors: { code: t.wrongCode }, values: { ...values, needCode: "1" } };
    }
  }

  await clearFailures(key);
  await createAdminSession(admin.id, admin.sessionVersion);
  await audit({ clinicId: null, actor: { type: "admin", id: admin.id }, action: "admin.ingresar", module: "admin" });
  redirect("/admin");
}

export async function adminLogout() {
  await deleteAdminSession();
  redirect("/admin/ingresar");
}

function setupSchema(m: Messages) {
  return z.object({
    token: z.string().min(1),
    name: z.string().trim().min(2, m.admin.actions.nameRequired),
    email: z.email(m.admin.actions.invalidEmail).trim().toLowerCase(),
    password: z.string().min(10, m.admin.actions.min10),
  });
}

/** Crea un administrador. Solo funciona con el ADMIN_SETUP_TOKEN del servidor. */
export async function setupAdmin(_prev: FormState, formData: FormData): Promise<FormState> {
  const { m } = await getMessages();
  const t = m.admin.actions;
  const values = formValues(formData, ["name", "email"]);
  const parsed = setupSchema(m).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const expected = process.env.ADMIN_SETUP_TOKEN;
  const locked = await lockedMinutes("admin-setup");
  if (locked) return { error: m.auth.errors.locked(locked), values };
  if (!expected || parsed.data.token !== expected) {
    await recordFailure("admin-setup");
    return { error: t.invalidSetupLink };
  }
  const db = await getDb();
  const [exists] = await db.select({ id: schema.admins.id }).from(schema.admins).where(eq(schema.admins.email, parsed.data.email)).limit(1);
  if (exists) return { fieldErrors: { email: t.adminExists }, values };
  const [admin] = await db
    .insert(schema.admins)
    .values({ name: parsed.data.name, email: parsed.data.email, passwordHash: await bcrypt.hash(parsed.data.password, 12) })
    .returning({ id: schema.admins.id });
  await createAdminSession(admin.id, 1);
  redirect("/admin");
}

function refresh(clinicId?: string) {
  revalidatePath("/admin", "layout");
  if (clinicId) revalidatePath(`/admin/consultorios/${clinicId}`);
}

const activateSchema = z.object({
  clinicId: z.string().uuid(),
  plan: z.enum(PLANS),
  months: z.coerce.number().int().min(1).max(36),
  note: z.string().trim().max(300).optional(),
});

/** Activa o renueva un consultorio (después de recibir el pago). */
export async function activateClinic(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const t = (await getMessages()).m.admin.actions;
  const parsed = activateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const { clinicId, plan, months, note } = parsed.data;
  const db = await getDb();
  const [clinic] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, clinicId)).limit(1);
  if (!clinic) return { error: t.clinicNotFound };
  const wasActive = clinic.accessStatus === "activa" && clinic.paidUntil && clinic.paidUntil > new Date();
  const paidUntil = extendFrom(clinic.paidUntil, months);
  await db.update(schema.clinics).set({ accessStatus: "activa", plan, paidUntil }).where(eq(schema.clinics.id, clinicId));
  await db.insert(schema.accessEvents).values({
    clinicId,
    adminId: admin.id,
    kind: wasActive ? "extendida" : "activada",
    detail: `Plan ${plan}, ${months} ${months === 1 ? "mes" : "meses"}${note ? `. ${note}` : ""}`,
  });
  await audit({ clinicId, actor: { type: "admin", id: admin.id }, action: wasActive ? "admin.extender" : "admin.activar", module: "admin", resource: { type: "consultorio", id: clinicId }, detail: { plan, months } });
  refresh(clinicId);
  return { ok: true, message: wasActive ? t.planExtended : t.clinicActivated };
}

export async function suspendClinic(formData: FormData) {
  const admin = await requireAdmin();
  const clinicId = String(formData.get("clinicId") ?? "");
  const db = await getDb();
  await db.update(schema.clinics).set({ accessStatus: "suspendida" }).where(eq(schema.clinics.id, clinicId));
  await db.insert(schema.accessEvents).values({ clinicId, adminId: admin.id, kind: "suspendida", detail: "Suspendida por el administrador" });
  await audit({ clinicId, actor: { type: "admin", id: admin.id }, action: "admin.suspender", module: "admin", resource: { type: "consultorio", id: clinicId } });
  refresh(clinicId);
}

/** Quita la suspensión sin cambiar la fecha de pago (si ya venció, sigue bloqueado hasta renovar). */
export async function unsuspendClinic(formData: FormData) {
  const admin = await requireAdmin();
  const clinicId = String(formData.get("clinicId") ?? "");
  const db = await getDb();
  const [clinic] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, clinicId)).limit(1);
  if (!clinic) return;
  await db
    .update(schema.clinics)
    .set({ accessStatus: clinic.paidUntil ? "activa" : "pendiente" })
    .where(eq(schema.clinics.id, clinicId));
  await db.insert(schema.accessEvents).values({ clinicId, adminId: admin.id, kind: "activada", detail: "Se quitó la suspensión" });
  refresh(clinicId);
}

export async function saveAdminNotes(formData: FormData) {
  await requireAdmin();
  const clinicId = String(formData.get("clinicId") ?? "");
  const notes = String(formData.get("adminNotes") ?? "").slice(0, 3000);
  const db = await getDb();
  await db.update(schema.clinics).set({ adminNotes: notes }).where(eq(schema.clinics.id, clinicId));
  refresh(clinicId);
}

const codesSchema = z.object({
  plan: z.enum(PLANS),
  months: z.coerce.number().int().min(1).max(36),
  quantity: z.coerce.number().int().min(1).max(50),
  expiresInDays: z.coerce.number().int().min(0).max(365),
  note: z.string().trim().max(200).optional(),
});

export type CodesState = FormState & { codes?: string[] };

export async function createAccessCodes(_prev: CodesState, formData: FormData): Promise<CodesState> {
  const admin = await requireAdmin();
  const t = (await getMessages()).m.admin.actions;
  const parsed = codesSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const { plan, months, quantity, expiresInDays, note } = parsed.data;
  const db = await getDb();
  const expiresAt = expiresInDays > 0 ? new Date(Date.now() + expiresInDays * 86_400_000) : null;
  const codes: string[] = [];
  for (let i = 0; i < quantity; i++) {
    // Reintenta si por casualidad sale un código repetido.
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateAccessCode();
      const [dup] = await db.select({ id: schema.accessCodes.id }).from(schema.accessCodes).where(eq(schema.accessCodes.code, code)).limit(1);
      if (dup) continue;
      await db.insert(schema.accessCodes).values({ code, plan, months, note: note ?? "", expiresAt, createdByAdminId: admin.id });
      codes.push(code);
      break;
    }
  }
  refresh();
  return { ok: true, message: t.codesCreated(codes.length), codes };
}

export async function revokeAccessCode(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const db = await getDb();
  await db.update(schema.accessCodes).set({ revoked: true }).where(eq(schema.accessCodes.id, id));
  refresh();
}

export type TempPasswordState = FormState & { tempPassword?: string; email?: string };

/**
 * Recuperar acceso sin correo: genera una contraseña temporal para el doctor (dueño del consultorio).
 * Se muestra una sola vez al administrador; el doctor debe cambiarla al entrar. Cierra sus sesiones abiertas.
 */
export async function resetOwnerPassword(_prev: TempPasswordState, formData: FormData): Promise<TempPasswordState> {
  const admin = await requireAdmin();
  const clinicId = String(formData.get("clinicId") ?? "");
  const db = await getDb();
  const [owner] = await db
    .select()
    .from(schema.users)
    .where(and(eq(schema.users.clinicId, clinicId), eq(schema.users.role, "owner")))
    .limit(1);
  if (!owner) return { error: (await getMessages()).m.admin.actions.noOwner };
  const tempPassword = generateTempPassword();
  await db
    .update(schema.users)
    .set({ passwordHash: await bcrypt.hash(tempPassword, 10), mustChangePassword: true, sessionVersion: owner.sessionVersion + 1 })
    .where(eq(schema.users.id, owner.id));
  await clearFailures(`doctor:${owner.email}`);
  await db.insert(schema.accessEvents).values({ clinicId, adminId: admin.id, kind: "contrasena", detail: "Contraseña temporal generada" });
  await audit({ clinicId, actor: { type: "admin", id: admin.id }, action: "admin.restablecer_contrasena", module: "admin", resource: { type: "usuario", id: owner.id } });
  refresh(clinicId);
  return { ok: true, tempPassword, email: owner.email };
}

function generateTempPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(10);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}
