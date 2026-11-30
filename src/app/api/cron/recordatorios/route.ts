import { timingSafeEqual } from "node:crypto";
import { sendDueReminders } from "@/lib/reminders";

/**
 * Tarea programada de recordatorios. Vercel Cron la llama con "Authorization: Bearer <CRON_SECRET>".
 * Sin CRON_SECRET configurado no hace nada (nadie de afuera puede dispararla).
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const ok = secret.length >= 16 && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return new Response("No autorizado", { status: 401 });
  const result = await sendDueReminders();
  console.log("[recordatorios]", JSON.stringify(result));
  return Response.json(result);
}
