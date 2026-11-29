"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import QRCode from "qrcode";
import { z } from "zod";
import { getDb, schema } from "@/db";
import type { Messages } from "@/i18n/messages";
import { getMessages } from "@/i18n/server";
import { createAdminSession, requireAdmin } from "@/lib/admin-auth";
import { type FormState, zodFieldErrors } from "@/lib/form";
import { newRecoveryCodes, newTotpSecret, totpUri, verifyTotp } from "@/lib/security";

export type TotpSetup = { ok: true; secret: string; qr: string } | { ok: false; error: string };

/** Paso 1: genera la clave y el QR. Todavía no queda activa. */
export async function startTotpSetup(): Promise<TotpSetup> {
  const admin = await requireAdmin();
  if (admin.totpEnabled) return { ok: false, error: (await getMessages()).m.admin.actions.totpAlreadyOn };
  const secret = newTotpSecret();
  const db = await getDb();
  await db.update(schema.admins).set({ totpSecret: secret }).where(eq(schema.admins.id, admin.id));
  const qr = await QRCode.toDataURL(totpUri(secret, admin.email), { margin: 1, width: 220 });
  return { ok: true, secret, qr };
}

export type TotpConfirm = FormState & { recoveryCodes?: string[] };

/** Paso 2: confirma con un código de la app, activa y entrega los códigos de recuperación (se muestran una sola vez). */
export async function confirmTotp(_prev: TotpConfirm, formData: FormData): Promise<TotpConfirm> {
  const admin = await requireAdmin();
  const t = (await getMessages()).m.admin.actions;
  const code = String(formData.get("code") ?? "");
  if (!admin.totpSecret || !verifyTotp(admin.totpSecret, code)) return { fieldErrors: { code: t.wrongCodeTime } };
  const { codes, hashes } = await newRecoveryCodes();
  const db = await getDb();
  await db.update(schema.admins).set({ totpEnabled: true, recoveryCodes: JSON.stringify(hashes) }).where(eq(schema.admins.id, admin.id));
  revalidatePath("/admin/seguridad");
  return { ok: true, message: t.totpEnabled, recoveryCodes: codes };
}

export async function regenerateRecoveryCodes(_prev: TotpConfirm, formData: FormData): Promise<TotpConfirm> {
  const admin = await requireAdmin();
  const t = (await getMessages()).m.admin.actions;
  const code = String(formData.get("code") ?? "");
  if (!admin.totpEnabled || !admin.totpSecret || !verifyTotp(admin.totpSecret, code)) return { fieldErrors: { code: t.wrongCode } };
  const { codes, hashes } = await newRecoveryCodes();
  const db = await getDb();
  await db.update(schema.admins).set({ recoveryCodes: JSON.stringify(hashes) }).where(eq(schema.admins.id, admin.id));
  revalidatePath("/admin/seguridad");
  return { ok: true, message: t.codesRegenerated, recoveryCodes: codes };
}

export async function disableTotp(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const t = (await getMessages()).m.admin.actions;
  const code = String(formData.get("code") ?? "");
  if (!admin.totpSecret || !verifyTotp(admin.totpSecret, code)) return { fieldErrors: { code: t.wrongCode } };
  const db = await getDb();
  await db.update(schema.admins).set({ totpEnabled: false, totpSecret: null, recoveryCodes: "[]" }).where(eq(schema.admins.id, admin.id));
  revalidatePath("/admin/seguridad");
  return { ok: true, message: t.totpDisabled };
}

function passwordSchema(m: Messages) {
  const t = m.admin.actions;
  return z
    .object({
      current: z.string().min(1, t.currentRequired),
      next: z.string().min(10, t.min10),
      confirm: z.string(),
    })
    .refine((v) => v.next === v.confirm, { message: t.mismatch, path: ["confirm"] });
}

/** Cambia la contraseña y cierra las demás sesiones abiertas. */
export async function changeAdminPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const { m } = await getMessages();
  const parsed = passwordSchema(m).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  if (!(await bcrypt.compare(parsed.data.current, admin.passwordHash))) return { fieldErrors: { current: m.admin.actions.wrongPassword } };
  const db = await getDb();
  const sessionVersion = admin.sessionVersion + 1;
  await db
    .update(schema.admins)
    .set({ passwordHash: await bcrypt.hash(parsed.data.next, 12), sessionVersion })
    .where(eq(schema.admins.id, admin.id));
  await createAdminSession(admin.id, sessionVersion);
  return { ok: true, message: m.admin.actions.passwordChanged };
}
