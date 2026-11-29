import { eq } from "drizzle-orm";
import { NextResponse, after } from "next/server";
import { getDb, schema } from "@/db";
import { handleIncomingMessage } from "@/lib/assistant/engine";
import { type WhatsAppWebhook, sendText, verifySignature } from "@/lib/whatsapp";

/** Verificación del webhook al configurarlo en Meta. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  if (mode === "subscribe" && token && token === process.env.WHATSAPP_VERIFY_TOKEN && challenge) {
    return new Response(challenge, { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

/** Mensajes entrantes. Se responde 200 de inmediato y se procesa después (Meta reintenta si tardamos). */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("x-hub-signature-256"))) {
    return new Response("Invalid signature", { status: 401 });
  }

  let payload: WhatsAppWebhook;
  try {
    payload = JSON.parse(raw) as WhatsAppWebhook;
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  after(async () => {
    const db = await getDb();
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        const phoneNumberId = value?.metadata?.phone_number_id;
        if (!phoneNumberId || !value?.messages?.length) continue;
        const [clinic] = await db.select({ id: schema.clinics.id }).from(schema.clinics).where(eq(schema.clinics.whatsappPhoneNumberId, phoneNumberId)).limit(1);
        if (!clinic) continue;

        for (const msg of value.messages) {
          // Evita procesar dos veces el mismo mensaje si Meta reintenta.
          const [seen] = await db.select({ id: schema.messages.id }).from(schema.messages).where(eq(schema.messages.externalId, msg.id)).limit(1);
          if (seen) continue;
          const text =
            msg.text?.body ?? msg.button?.text ?? msg.interactive?.button_reply?.title ?? msg.interactive?.list_reply?.title ?? "";
          if (!text) continue; // audios, imágenes, etc.: fase posterior
          try {
            const result = await handleIncomingMessage({ clinicId: clinic.id, phone: msg.from, text, externalId: msg.id });
            for (const r of result.replies) await sendText(phoneNumberId, msg.from, r);
          } catch (err) {
            console.error("Error procesando mensaje de WhatsApp", err);
          }
        }
      }
    }
  });

  return NextResponse.json({ ok: true });
}
