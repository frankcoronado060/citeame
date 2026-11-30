import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Cliente mínimo de WhatsApp Cloud API (Meta).
 * Variables: WHATSAPP_TOKEN, WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN, WHATSAPP_GRAPH_VERSION (opcional).
 */
const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_VERSION || "v23.0";

export function whatsappConfigured() {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_VERIFY_TOKEN);
}

/** Verifica la firma X-Hub-Signature-256 que Meta pone en cada webhook. */
export function verifySignature(rawBody: string, signatureHeader: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !signatureHeader?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const given = signatureHeader.slice("sha256=".length);
  if (given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(expected, "hex"));
}

/** Envía un mensaje de texto. Devuelve el id del mensaje en WhatsApp, o null si falló. */
export async function sendText(phoneNumberId: string, to: string, body: string): Promise<string | null> {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token) return null;
  const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: false } }),
  });
  if (!res.ok) {
    console.error("WhatsApp sendText falló", res.status, await res.text().catch(() => ""));
    return null;
  }
  const data = (await res.json()) as { messages?: { id: string }[] };
  return data.messages?.[0]?.id ?? null;
}

/**
 * Envía una plantilla aprobada por Meta. Es la única forma de escribirle primero a un paciente
 * (recordatorios, avisos de lista de espera): fuera de las 24 h de conversación, Meta no deja mandar texto libre.
 * `params` llena las variables {{1}}, {{2}}… del cuerpo de la plantilla, en orden.
 */
export async function sendTemplate(phoneNumberId: string, to: string, name: string, language: string, params: string[]): Promise<string | null> {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token) return null;
  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: { name, language: { code: language }, components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }] },
      }),
    });
    if (!res.ok) {
      console.error("WhatsApp sendTemplate falló", res.status, await res.text().catch(() => ""));
      return null;
    }
    const data = (await res.json()) as { messages?: { id: string }[] };
    return data.messages?.[0]?.id ?? null;
  } catch (err) {
    console.error("WhatsApp sendTemplate no se pudo enviar", err);
    return null;
  }
}

/** Nombre e idioma de una plantilla configurada en .env (vacío = esa plantilla no está lista en Meta). */
export function templateFor(kind: "recordatorio" | "espera") {
  const name = (kind === "recordatorio" ? process.env.WHATSAPP_TEMPLATE_RECORDATORIO : process.env.WHATSAPP_TEMPLATE_ESPERA)?.trim();
  if (!name || !whatsappConfigured()) return null;
  return { name, language: process.env.WHATSAPP_TEMPLATE_IDIOMA?.trim() || "es" };
}

/** Forma (parcial) del webhook de mensajes entrantes. */
export type WhatsAppWebhook = {
  object?: string;
  entry?: {
    changes?: {
      value?: {
        metadata?: { phone_number_id?: string };
        messages?: { id: string; from: string; type: string; text?: { body?: string }; button?: { text?: string }; interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } } }[];
      };
    }[];
  }[];
};
