import { NextResponse, after } from "next/server";
import { type WhatsAppWebhook, sendText, verifySignature } from "@/lib/whatsapp";
import { processWhatsAppWebhook } from "@/lib/whatsapp-inbound";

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

  after(() => processWhatsAppWebhook(payload, sendText).then(() => undefined));

  return NextResponse.json({ ok: true });
}
