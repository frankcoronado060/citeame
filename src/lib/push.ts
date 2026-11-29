import "server-only";
import { eq, inArray } from "drizzle-orm";
import webpush from "web-push";
import { getDb, schema } from "@/db";

let configured: boolean | null = null;

function ensureConfigured() {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (configured = false);
  webpush.setVapidDetails(process.env.APP_URL?.startsWith("https://") ? process.env.APP_URL : "https://citeame.co", pub, priv);
  return (configured = true);
}

export function pushConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export type PushMessage = { title: string; body: string; url?: string; tag?: string };

/**
 * Envía una notificación a todos los celulares del consultorio que la activaron.
 * Nunca lanza error: si falla, la cita igual queda guardada. Borra suscripciones que ya no existen.
 */
export async function notifyClinic(clinicId: string, msg: PushMessage) {
  try {
    if (!ensureConfigured()) return 0;
    const db = await getDb();
    const subs = await db.select().from(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.clinicId, clinicId));
    const gone: string[] = [];
    let sent = 0;
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 60 * 60 * 12 });
          sent++;
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) gone.push(s.id);
        }
      }),
    );
    if (gone.length) await db.delete(schema.pushSubscriptions).where(inArray(schema.pushSubscriptions.id, gone));
    return sent;
  } catch (err) {
    console.error("[push] no se pudo notificar", err);
    return 0;
  }
}

/** "Laura Gómez Ruiz" → "Laura G." (lo justo para reconocer al paciente en la notificación). */
export function shortName(name: string) {
  const [first, second] = name.trim().split(/\s+/);
  return second ? `${first} ${second[0].toUpperCase()}.` : first;
}
