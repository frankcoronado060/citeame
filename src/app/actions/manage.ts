"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { getMessages } from "@/i18n/server";
import { getAvailableSlots, isBookable, isSlotClash } from "@/lib/availability";
import { audit } from "@/lib/audit";
import { slotFreed } from "@/lib/waitlist-notify";
import { canSelfServe, loadByToken } from "@/lib/manage";
import { isValidDateStr, isValidTimeStr } from "@/lib/time";

export async function slotsForToken(token: string, date: string): Promise<string[]> {
  const row = await loadByToken(token);
  if (!row || !canSelfServe(row) || !isValidDateStr(date)) return [];
  const duration = Math.round((row.appointment.endsAt.getTime() - row.appointment.startsAt.getTime()) / 60_000);
  return getAvailableSlots(row.clinic, date, duration);
}

export type ManageResult = { ok: true } | { ok: false; error: string };

export async function rescheduleByToken(token: string, date: string, time: string): Promise<ManageResult> {
  const e = (await getMessages()).m.patient.errors;
  const row = await loadByToken(token);
  if (!row) return { ok: false, error: e.notFound };
  if (!canSelfServe(row)) return { ok: false, error: e.cantChange };
  if (!isValidDateStr(date) || !isValidTimeStr(time)) return { ok: false, error: e.pickDayTime };
  const duration = Math.round((row.appointment.endsAt.getTime() - row.appointment.startsAt.getTime()) / 60_000);
  const check = await isBookable(row.clinic, date, time, duration, row.appointment.id);
  if (!check.ok) return { ok: false, error: e.slotUnavailable };
  const db = await getDb();
  try {
    await db
      .update(schema.appointments)
      .set({ startsAt: check.startsAt, endsAt: check.endsAt, status: "confirmada" })
      .where(and(eq(schema.appointments.id, row.appointment.id), eq(schema.appointments.manageToken, token)));
  } catch (err) {
    if (isSlotClash(err)) return { ok: false, error: e.slotUnavailable };
    throw err;
  }
  await audit({ clinicId: row.clinic.id, actor: { type: "paciente", id: row.appointment.patientId }, action: "cita.reprogramar", module: "link_paciente", resource: { type: "cita", id: row.appointment.id }, detail: { antes: row.appointment.startsAt, despues: check.startsAt } });
  await slotFreed(row.clinic, row.appointment);
  revalidatePath(`/cita/${token}`);
  revalidatePath("/panel", "layout");
  return { ok: true };
}

export async function cancelByToken(token: string): Promise<ManageResult> {
  const e = (await getMessages()).m.patient.errors;
  const row = await loadByToken(token);
  if (!row) return { ok: false, error: e.notFound };
  if (!canSelfServe(row)) return { ok: false, error: e.cantCancel };
  const db = await getDb();
  await db
    .update(schema.appointments)
    .set({ status: "cancelada" })
    .where(and(eq(schema.appointments.id, row.appointment.id), eq(schema.appointments.manageToken, token)));
  await audit({ clinicId: row.clinic.id, actor: { type: "paciente", id: row.appointment.patientId }, action: "cita.cancelar", module: "link_paciente", resource: { type: "cita", id: row.appointment.id } });
  await slotFreed(row.clinic, row.appointment);
  revalidatePath(`/cita/${token}`);
  revalidatePath("/panel", "layout");
  return { ok: true };
}

export async function confirmByToken(token: string): Promise<ManageResult> {
  const e = (await getMessages()).m.patient.errors;
  const row = await loadByToken(token);
  if (!row || row.appointment.status !== "pendiente") return { ok: false, error: e.nothingToConfirm };
  const db = await getDb();
  await db.update(schema.appointments).set({ status: "confirmada" }).where(eq(schema.appointments.id, row.appointment.id));
  await audit({ clinicId: row.clinic.id, actor: { type: "paciente", id: row.appointment.patientId }, action: "cita.confirmar", module: "link_paciente", resource: { type: "cita", id: row.appointment.id } });
  revalidatePath(`/cita/${token}`);
  revalidatePath("/panel", "layout");
  return { ok: true };
}
