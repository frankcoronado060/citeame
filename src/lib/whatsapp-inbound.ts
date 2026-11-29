import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { handleIncomingMessage } from "@/lib/assistant/engine";
import type { WhatsAppWebhook } from "@/lib/whatsapp";

type Send = (phoneNumberId: string, to: string, body: string) => Promise<string | null>;

/** ¿El error es porque ese mensaje de WhatsApp ya se había guardado (reintento de Meta)? */
function isDuplicate(err: unknown) {
  for (let e: unknown = err, i = 0; e && i < 5; e = (e as { cause?: unknown }).cause, i++) {
    if ((e as { code?: unknown }).code === "23505") return true;
  }
  return false;
}

/**
 * Procesa un aviso de WhatsApp ya verificado (firma válida).
 * - El consultorio sale del número de WhatsApp que recibió el mensaje, nunca de lo que diga el paciente.
 * - Cada mensaje se procesa una sola vez aunque Meta lo reenvíe (también si llegan dos copias a la vez).
 * - Un mensaje que falla no detiene los demás.
 */
export async function processWhatsAppWebhook(payload: WhatsAppWebhook, send: Send) {
  const db = await getDb();
  const summary = { processed: 0, duplicates: 0, ignored: 0, failed: 0 };
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      const phoneNumberId = value?.metadata?.phone_number_id;
      if (!phoneNumberId || !value?.messages?.length) continue;
      const [clinic] = await db
        .select({ id: schema.clinics.id })
        .from(schema.clinics)
        .where(eq(schema.clinics.whatsappPhoneNumberId, phoneNumberId))
        .limit(1);
      if (!clinic) {
        summary.ignored += value.messages.length;
        continue;
      }

      for (const msg of value.messages) {
        const [seen] = await db.select({ id: schema.messages.id }).from(schema.messages).where(eq(schema.messages.externalId, msg.id)).limit(1);
        if (seen) {
          summary.duplicates++;
          continue;
        }
        const text = msg.text?.body ?? msg.button?.text ?? msg.interactive?.button_reply?.title ?? msg.interactive?.list_reply?.title ?? "";
        if (!text) {
          summary.ignored++; // audios, imágenes, etc.: fase posterior
          continue;
        }
        try {
          const result = await handleIncomingMessage({ clinicId: clinic.id, phone: msg.from, text, externalId: msg.id });
          for (const r of result.replies) await send(phoneNumberId, msg.from, r);
          summary.processed++;
        } catch (err) {
          if (isDuplicate(err)) {
            summary.duplicates++; // otra copia del mismo aviso lo está procesando
            continue;
          }
          summary.failed++;
          console.error("Error procesando mensaje de WhatsApp", err);
        }
      }
    }
  }
  return summary;
}
