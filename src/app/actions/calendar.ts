"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { getMessages } from "@/i18n/server";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { calendarFeedUrl, newCalendarToken } from "@/lib/tokens";

export type CalendarState = { ok?: boolean; error?: string; message?: string; url?: string | null };

async function context() {
  const { clinic, user } = await requireUser();
  const t = (await getMessages()).m.settings.settings.calendar;
  return { clinic, user, t, allowed: can(user, "calendario.gestionar") };
}

/** Crea el link privado de calendario, o lo cambia por uno nuevo (el anterior deja de funcionar). */
export async function createCalendarLink(): Promise<CalendarState> {
  const { clinic, user, t, allowed } = await context();
  if (!allowed) return { error: t.ownerOnly };
  const token = newCalendarToken();
  const db = await getDb();
  await db.update(schema.clinics).set({ calendarToken: token }).where(eq(schema.clinics.id, clinic.id));
  const regenerated = Boolean(clinic.calendarToken);
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: regenerated ? "calendario.cambiar_link" : "calendario.crear_link", module: "panel", resource: { type: "calendario" } });
  revalidatePath("/panel/ajustes");
  return { ok: true, message: regenerated ? t.regenerated : t.created, url: calendarFeedUrl(token) };
}

export async function disableCalendarLink(): Promise<CalendarState> {
  const { clinic, user, t, allowed } = await context();
  if (!allowed) return { error: t.ownerOnly };
  const db = await getDb();
  await db.update(schema.clinics).set({ calendarToken: null }).where(eq(schema.clinics.id, clinic.id));
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "calendario.apagar_link", module: "panel", resource: { type: "calendario" } });
  revalidatePath("/panel/ajustes");
  return { ok: true, message: t.disabled, url: null };
}

export async function setCalendarShowNames(show: boolean): Promise<CalendarState> {
  const { clinic, user, t, allowed } = await context();
  if (!allowed) return { error: t.ownerOnly };
  const db = await getDb();
  await db.update(schema.clinics).set({ calendarShowNames: show }).where(eq(schema.clinics.id, clinic.id));
  await audit({ clinicId: clinic.id, actor: { type: "usuario", id: user.id }, action: "calendario.nombres", module: "panel", resource: { type: "calendario" }, detail: { mostrarNombres: show } });
  revalidatePath("/panel/ajustes");
  return { ok: true, message: t.namesSaved };
}
