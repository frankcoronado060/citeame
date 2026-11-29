"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getMessages } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { notifyClinic } from "@/lib/push";

const subSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(300), auth: z.string().min(5).max(100) }),
});

/** Guarda la suscripción de este celular o computador para recibir avisos del consultorio. */
export async function subscribePush(raw: unknown, userAgent: string) {
  const { user, clinic } = await requireUser();
  const parsed = subSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const };
  const db = await getDb();
  const values = {
    userId: user.id,
    clinicId: clinic.id,
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
    userAgent: userAgent.slice(0, 300),
  };
  await db
    .insert(schema.pushSubscriptions)
    .values(values)
    .onConflictDoUpdate({ target: schema.pushSubscriptions.endpoint, set: values });
  return { ok: true as const };
}

export async function unsubscribePush(endpoint: string) {
  const { user } = await requireUser();
  const db = await getDb();
  await db.delete(schema.pushSubscriptions).where(and(eq(schema.pushSubscriptions.endpoint, endpoint), eq(schema.pushSubscriptions.userId, user.id)));
  return { ok: true as const };
}

export async function sendTestPush() {
  const { clinic } = await requireUser();
  const t = (await getMessages()).m.settings.settings.push;
  const sent = await notifyClinic(clinic.id, { title: t.testTitle, body: t.testBody, url: "/panel", tag: "prueba" });
  return { sent };
}
