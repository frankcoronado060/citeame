import "server-only";
import { and, count, eq, gte, lt } from "drizzle-orm";
import { headers } from "next/headers";
import { getDb, schema } from "@/db";

/**
 * Límite simple guardado en la base de datos (funciona igual con varias instancias del servidor).
 * Devuelve true y registra el intento si todavía está dentro del límite.
 */
export async function takeRateLimit(key: string, limit: number, windowMs: number, now = new Date()): Promise<boolean> {
  const db = await getDb();
  const since = new Date(now.getTime() - windowMs);
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.rateEvents)
    .where(and(eq(schema.rateEvents.key, key), gte(schema.rateEvents.createdAt, since)));
  if (n >= limit) return false;
  await db.insert(schema.rateEvents).values({ key, createdAt: now });
  // Limpieza de vez en cuando: se borran eventos de más de 2 días.
  if (Math.random() < 0.02) {
    await db.delete(schema.rateEvents).where(lt(schema.rateEvents.createdAt, new Date(now.getTime() - 2 * 86_400_000)));
  }
  return true;
}

/** IP del visitante según los encabezados del proxy (Vercel pone x-forwarded-for). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "desconocida").trim();
}
