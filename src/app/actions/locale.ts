"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb, schema } from "@/db";
import { isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth";

/** Guarda el idioma elegido en este navegador por un año (y en la cuenta, si hay sesión, para sus correos). */
export async function setLocale(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: false });
  const current = await getCurrentUser().catch(() => null);
  if (current) {
    const db = await getDb();
    await db.update(schema.users).set({ locale }).where(eq(schema.users.id, current.user.id));
  }
}
