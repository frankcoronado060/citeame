"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { getMessages } from "@/i18n/server";
import { handleIncomingMessage } from "@/lib/assistant/engine";
import { requireUser } from "@/lib/auth";
import { normalizePhone } from "@/lib/format";
import { sendText } from "@/lib/whatsapp";

function refresh() {
  revalidatePath("/panel", "layout");
}

async function ownConversation(clinicId: string, id: string) {
  const db = await getDb();
  const [conv] = await db
    .select()
    .from(schema.conversations)
    .where(and(eq(schema.conversations.id, id), eq(schema.conversations.clinicId, clinicId)))
    .limit(1);
  return conv ?? null;
}

export type SimulatorResult = { ok: true; conversationId: string; replies: string[]; status: string } | { ok: false; error: string };

/** Simulador: escribe como si fueras un paciente en WhatsApp. Usa el mismo motor que el webhook. */
export async function simulateIncoming(phone: string, text: string): Promise<SimulatorResult> {
  const { clinic } = await requireUser();
  const { m } = await getMessages();
  const cleanPhone = normalizePhone(phone);
  if (cleanPhone.length < 10) return { ok: false, error: m.panel.conversations.errorPhone };
  if (!text.trim()) return { ok: false, error: m.panel.conversations.errorMessage };
  const result = await handleIncomingMessage({ clinicId: clinic.id, phone: cleanPhone, text });
  refresh();
  return { ok: true, ...result };
}

/** El doctor o la secretaria toman la conversación: la IA deja de responder. */
export async function takeConversation(formData: FormData) {
  const { clinic } = await requireUser();
  const conv = await ownConversation(clinic.id, String(formData.get("id") ?? ""));
  if (!conv) return;
  const { m } = await getMessages();
  const db = await getDb();
  await db.update(schema.conversations).set({ status: "tomada_por_humano" }).where(eq(schema.conversations.id, conv.id));
  await db.insert(schema.messages).values({ conversationId: conv.id, role: "sistema", body: m.panel.conversations.systemTaken });
  refresh();
}

/** Devuelve la conversación a la IA (por ejemplo, cuando el doctor ya resolvió la duda). */
export async function returnToAssistant(formData: FormData) {
  const { clinic } = await requireUser();
  const conv = await ownConversation(clinic.id, String(formData.get("id") ?? ""));
  if (!conv) return;
  const { m } = await getMessages();
  const db = await getDb();
  await db
    .update(schema.conversations)
    .set({ status: "ia", handoffReason: null, handedOffAt: null, takenByContactId: null })
    .where(eq(schema.conversations.id, conv.id));
  await db.insert(schema.messages).values({ conversationId: conv.id, role: "sistema", body: m.panel.conversations.systemReturned });
  refresh();
}

/** Respuesta escrita por el consultorio. Si WhatsApp está conectado, se envía al paciente. */
export async function replyAsClinic(formData: FormData) {
  const { clinic } = await requireUser();
  const conv = await ownConversation(clinic.id, String(formData.get("id") ?? ""));
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  if (!conv || !body) return;
  const db = await getDb();
  let externalId = "";
  if (clinic.whatsappPhoneNumberId) externalId = (await sendText(clinic.whatsappPhoneNumberId, conv.phone, body)) ?? "";
  await db.insert(schema.messages).values({ conversationId: conv.id, role: "doctor", body, externalId });
  // Al responder, la conversación queda en manos del consultorio hasta que la devuelvan a la IA.
  await db
    .update(schema.conversations)
    .set({ status: "tomada_por_humano", lastMessageAt: new Date() })
    .where(eq(schema.conversations.id, conv.id));
  refresh();
}
