import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";

process.env.ANTHROPIC_API_KEY = "llave-falsa-de-prueba";
process.env.WHATSAPP_APP_SECRET = "secreto-falso-de-prueba";

// Modelo simulado: nunca se llama a la API real ni se envían mensajes reales.
const create = vi.fn(async () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "Hola, con gusto le ayudo." }] }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { beta = { messages: { create } }; } }));

const { getDb, schema } = await import("@/db");
const { processWhatsAppWebhook } = await import("@/lib/whatsapp-inbound");
const { verifySignature } = await import("@/lib/whatsapp");
const { createClinic } = await import("./helpers");

const active = { accessStatus: "activa" as const, paidUntil: new Date(Date.now() + 30 * 86_400_000) };

function webhook(phoneNumberId: string, msgId: string, text = "Hola, quiero una cita") {
  return { entry: [{ changes: [{ value: { metadata: { phone_number_id: phoneNumberId }, messages: [{ id: msgId, from: "573001234567", type: "text", text: { body: text } }] } }] }] };
}

describe("WhatsApp entrante", () => {
  it("verifica la firma de Meta", () => {
    const body = JSON.stringify({ a: 1 });
    const good = "sha256=" + createHmac("sha256", "secreto-falso-de-prueba").update(body).digest("hex");
    expect(verifySignature(body, good)).toBe(true);
    expect(verifySignature(body + " ", good)).toBe(false);
    expect(verifySignature(body, null)).toBe(false);
    expect(verifySignature(body, "sha256=abc")).toBe(false);
  });

  it("dos copias del mismo aviso al mismo tiempo se responden una sola vez", async () => {
    const { clinic } = await createClinic({ ...active, whatsappPhoneNumberId: `pn-${Math.random()}` });
    const send = vi.fn(async () => "wamid.salida");
    create.mockClear();
    const payload = webhook(clinic.whatsappPhoneNumberId!, `wamid.${Math.random()}`);
    const [r1, r2] = await Promise.all([processWhatsAppWebhook(payload, send), processWhatsAppWebhook(payload, send)]);
    expect(r1.processed + r2.processed).toBe(1);
    expect(r1.duplicates + r2.duplicates).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    // Y un reintento más tarde tampoco responde.
    const r3 = await processWhatsAppWebhook(payload, send);
    expect(r3.duplicates).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    const db = await getDb();
    const saved = await db.select().from(schema.messages).where(eq(schema.messages.externalId, payload.entry[0].changes[0].value.messages[0].id));
    expect(saved).toHaveLength(1);
  });

  it("ignora números de WhatsApp que no son de ningún consultorio", async () => {
    const send = vi.fn(async () => null);
    const r = await processWhatsAppWebhook(webhook("numero-desconocido", "wamid.x"), send);
    expect(r.ignored).toBe(1);
    expect(send).not.toHaveBeenCalled();
  });
});
