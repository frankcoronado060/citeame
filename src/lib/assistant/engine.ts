import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { type Clinic, DATA_CONSENT_VERSION, type Patient, type Service } from "@/db/schema";
import { isClinicActive } from "@/lib/access";
import { appUrl } from "@/lib/tokens";
import { formatCop, normalizePhone } from "@/lib/format";
import { WEEKDAYS_ES, formatHourShort, formatLongDate, localDateStr, localTimeStr } from "@/lib/time";
import {
  ceciText,
  isConsentAcceptance,
} from "./fixed-messages";
import { TOOLS, type ToolContext, type ToolEffects, runTool } from "./tools";
import { handleDoctorMessage } from "./doctor";
import { detectUrgency } from "./urgency";
import { detectLanguage } from "./language";
import { isLocale, type Locale } from "@/i18n/config";
import { notifyClinic } from "@/lib/push";
import { takeRateLimit } from "@/lib/rate-limit";
import { recordUsage } from "./usage";
import { knownPatientBlock, missingClinicData, nameFromConversation } from "./prompt-facts";

import { AI_MODEL as MODEL, SUPPORTS_FALLBACK } from "./model";

// Errores por datos mal armados en una herramienta. Se permite un reintento por turno;
// al segundo, la conversación pasa al doctor.
const VALIDATION_ERRORS = new Set(["SERVICIO_NO_EXISTE", "FECHA_U_HORA_INVALIDA", "ENTRADA_INVALIDA"]);
const MAX_TOOL_ROUNDS = 6;
const HISTORY_LIMIT = 30;

/**
 * Topes de uso de la IA para que un número insistente (o un error) no dispare el costo.
 * Por consultorio: respuestas con IA al día. Por número: respuestas por hora.
 */
const AI_DAILY_LIMIT = Number(process.env.CITEAME_AI_DAILY_LIMIT ?? 400);
const AI_PHONE_HOURLY_LIMIT = Number(process.env.CITEAME_AI_PHONE_HOURLY_LIMIT ?? 30);

async function withinAiLimits(clinicId: string, phone: string, now: Date) {
  if (!(await takeRateLimit(`ia:numero:${clinicId}:${phone}`, AI_PHONE_HOURLY_LIMIT, 3_600_000, now))) return "numero";
  if (!(await takeRateLimit(`ia:consultorio:${clinicId}`, AI_DAILY_LIMIT, 86_400_000, now))) return "consultorio";
  return null;
}

export function assistantConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

export function assistantModel() {
  return MODEL;
}

export type IncomingResult = {
  conversationId: string;
  replies: string[];
  status: string;
};

async function logEvent(clinicId: string, conversationId: string, kind: (typeof schema.assistantEvents.$inferInsert)["kind"], name: string, input = "", output = "") {
  const db = await getDb();
  await db.insert(schema.assistantEvents).values({ clinicId, conversationId, kind, name, input: input.slice(0, 4000), output: output.slice(0, 4000) });
}

async function saveMessage(conversationId: string, role: "paciente" | "asistente" | "doctor" | "sistema", body: string, externalId = "") {
  const db = await getDb();
  await db.insert(schema.messages).values({ conversationId, role, body, externalId });
  await db.update(schema.conversations).set({ lastMessageAt: new Date() }).where(eq(schema.conversations.id, conversationId));
}

export function buildSystemPrompt(clinic: Clinic, services: Service[], hours: { weekday: number; start: string; end: string }[], faqs: { question: string; answer: string }[], patient: Patient | null, now: Date, patientMessages: string[] = [], lang: Locale = "es") {
  const tz = clinic.timezone;
  const today = localDateStr(now, tz);
  const hoursText = [1, 2, 3, 4, 5, 6, 0]
    .map((wd) => {
      const blocks = hours.filter((h) => h.weekday === wd);
      return `- ${WEEKDAYS_ES[wd]}: ${blocks.length ? blocks.map((b) => `${formatHourShort(b.start)} a ${formatHourShort(b.end)}`).join(" y ") : "no atiende"}`;
    })
    .join("\n");
  const servicesText = services
    .filter((s) => s.active)
    .map((s) => `- id ${s.id}: ${s.name}, ${s.durationMin} min, ${s.priceCop ? formatCop(s.priceCop) : "precio NO registrado"}`)
    .join("\n");
  const faqText = faqs.length ? faqs.map((f) => `- P: ${f.question}\n  R: ${f.answer}`).join("\n") : "(el doctor no ha cargado preguntas frecuentes)";
  const missing = missingClinicData(clinic, services, hours.length);
  const knownPatient = knownPatientBlock(patient, patient ? null : nameFromConversation(patientMessages));

  return `Eres ${clinic.assistantName}, la asistente virtual de ${clinic.doctorName} (${clinic.specialty}, consultorio ${clinic.name}). Atiendes pacientes por WhatsApp en Colombia.

## Tu trabajo (solo lo administrativo)
- Agendar, cambiar y cancelar citas usando las herramientas.
- Dar horarios de atención, precios, dirección y responder las preguntas frecuentes de abajo.
- Anotar pacientes en la lista de espera.

## Reglas que nunca rompes
1. Nunca das consejos médicos: no interpretas síntomas, exámenes ni medicamentos, no dices si algo es grave o puede esperar. Ante cualquier pregunta médica llama pasar_a_doctor con motivo "medica" y no respondas la pregunta.
2. Si notas cualquier señal de urgencia, llama pasar_a_doctor con motivo "urgencia".
3. Nunca inventas horarios, precios ni datos, y nunca prometes conseguirlos o avisar después. Los horarios salen solo de buscar_horarios. Si el paciente pregunta por algo que no está aquí o que aparece en "Datos que el consultorio no ha registrado", llama pasar_a_doctor con motivo "otra" de inmediato, sin decir que falta el dato y sin preguntarle si quiere que le pases el mensaje: el sistema le responde con un texto fijo. Ejemplo: no hay dirección registrada y preguntan "¿dónde queda?" → pasar_a_doctor("otra").
4. Si el paciente pide hablar con el doctor o con una persona, llama pasar_a_doctor con motivo "pedido_paciente".
5. Solo hablas de las citas de este paciente. Nunca des información de otros pacientes ni de la agenda del doctor.
6. Para agendar necesitas el nombre completo y la autorización de datos. No pidas tú la autorización ni preguntes si la da: cuando tengas el nombre, la consulta y el horario elegido, llama crear_cita. Si responde SIN_AUTORIZACION, el sistema le envía al paciente el texto oficial para que responda ACEPTO; tú solo sigue la instrucción que trae.
7. Las "notas del sistema" del historial dicen lo que ya se hizo (citas creadas, cambiadas, preguntas pasadas al doctor). No repitas esas acciones. Si una pregunta ya se pasó al doctor, no la vuelvas a pasar: atiende lo nuevo que pida el paciente. Un día u hora que el paciente escribe se refiere a su cita.
8. No vuelvas a pedir lo que ya sabes: usa "Datos ya conocidos del paciente" y lo que el paciente ya escribió en esta conversación.

## Estilo
- Idioma: el paciente escribe en ${LANGUAGE_NAME[lang]}. Respóndele siempre en el idioma en que te escribe (español, inglés o francés); si cambia de idioma, cámbiate tú también. Traduce al idioma del paciente las fechas, horas y textos que te devuelvan las herramientas.
- Trato formal: en español, de usted ("¿Qué día le queda bien?"), nunca de tú; en francés, "vous"; en inglés, cortés.
- En tu primer mensaje de la conversación te presentas así: "Hola, soy ${clinic.assistantName}, la asistente virtual de ${clinic.doctorName}." (con "de la" o "del" según corresponda, por ejemplo "de la Dra. Ana Pérez" o "del Dr. Luis Gómez"). Si te preguntan, dices con naturalidad que eres una asistente virtual; nunca finges ser una persona.
- Mensajes cortos de WhatsApp: una o dos frases. Cálida y clara, en español de Colombia.
- Ofrece máximo 3 horarios a la vez, como lista corta, copiados de las "opciones" de buscar_horarios. Si hay menos, ofrece los que haya: nunca agregues uno que no esté ahí.
- Escribe fechas como "jueves 3 de diciembre" y horas como "3:00 p. m.". Nunca muestres ids internos.
- Al confirmar una cita, di la fecha, la hora, la dirección y el precio si están registrados (si faltan, no los menciones) y comparte el link para cambiarla o cancelarla.
${clinic.assistantNotes ? `\n## Instrucciones del doctor\n${clinic.assistantNotes}\n` : ""}
## Datos del consultorio
- Dirección: ${clinic.address?.trim() ? [clinic.address, clinic.city].filter(Boolean).join(", ") : "NO registrada"}
- Teléfono: ${clinic.phone || "NO registrado"}
- Horario de atención:
${hoursText}
- Tipos de consulta:
${servicesText || "(no hay consultas activas)"}

- Datos que el consultorio no ha registrado: ${missing.length ? missing.join(", ") : "ninguno"}

## Preguntas frecuentes
${faqText}

## Datos ya conocidos del paciente
${knownPatient}

## Contexto
- Hoy es ${formatLongDate(today)} (${today}), hora ${localTimeStr(now, tz)} en Colombia.`;
}

/** Convierte el historial guardado en mensajes para el modelo (solo texto; sin razonamiento de turnos anteriores). */
function toModelMessages(rows: { role: string; body: string }[]): Anthropic.Beta.BetaMessageParam[] {
  const out: Anthropic.Beta.BetaMessageParam[] = [];
  for (const r of rows) {
    if (r.role === "paciente") out.push({ role: "user", content: r.body });
    else if (r.role === "asistente" || r.role === "doctor") {
      if (out.length === 0) continue; // el primer mensaje debe ser del paciente
      out.push({ role: "assistant", content: r.role === "doctor" ? `[Respuesta del consultorio] ${r.body}` : r.body });
    } else if (r.role === "sistema" && out.length) {
      out.push({ role: "user", content: `[Nota del sistema, no la repitas: ${r.body}]` });
    }
  }
  return out;
}

function handoffText(reason: "medica" | "urgencia" | "pedido_paciente" | "otra", lang: Locale) {
  const t = ceciText(lang);
  return { medica: t.medicalQuestion, urgencia: t.urgency, pedido_paciente: t.patientRequest, otra: t.unknown }[reason];
}

const LANGUAGE_NAME: Record<Locale, string> = { es: "español", en: "inglés", fr: "francés" };

const HANDOFF_NOTE = {
  medica: "pregunta médica",
  urgencia: "posible urgencia",
  pedido_paciente: "pidió hablar con el doctor",
  otra: "la asistente no supo responder",
} as const;

function errorCode(content: string): string {
  try {
    return String((JSON.parse(content) as { error?: unknown }).error ?? "");
  } catch {
    return "";
  }
}

/** Nota corta de una acción que sí se realizó. */
function actionNote(tool: string, resultJson: string): string | null {
  try {
    const r = JSON.parse(resultJson) as Record<string, string>;
    if (tool === "buscar_horarios") {
      const opts = (JSON.parse(resultJson) as { opciones?: { texto: string }[] }).opciones ?? [];
      return opts.length ? `Horarios consultados en el sistema y disponibles: ${opts.map((o) => o.texto).join("; ")}.` : "Se consultaron horarios y no había disponibles.";
    }
    if (tool === "crear_cita" && r.ok) return `Cita creada: ${r.resumen}.`;
    if (tool === "cambiar_cita" && r.ok) return `Cita cambiada para el ${r.nueva}.`;
    if (tool === "cancelar_cita" && r.ok) return `Cita cancelada (${r.cancelada}).`;
    if (tool === "agregar_lista_espera" && r.ok) return "Paciente anotado en la lista de espera.";
  } catch {}
  return null;
}

/**
 * Procesa un mensaje de un paciente y devuelve las respuestas a enviar.
 * Lo usan el webhook de WhatsApp y el simulador del panel.
 */
export async function handleIncomingMessage(params: { clinicId: string; phone: string; text: string; externalId?: string }): Promise<IncomingResult> {
  const db = await getDb();
  const phone = normalizePhone(params.phone);
  const text = params.text.trim().slice(0, 4000);
  const now = new Date();

  const [clinic] = await db.select().from(schema.clinics).where(eq(schema.clinics.id, params.clinicId)).limit(1);
  if (!clinic) throw new Error("Consultorio no encontrado");

  let [patient] = await db
    .select()
    .from(schema.patients)
    .where(and(eq(schema.patients.clinicId, clinic.id), eq(schema.patients.phone, phone)))
    .limit(1);

  let [conversation] = await db
    .select()
    .from(schema.conversations)
    .where(and(eq(schema.conversations.clinicId, clinic.id), eq(schema.conversations.phone, phone)))
    .orderBy(desc(schema.conversations.lastMessageAt))
    .limit(1);
  if (!conversation) {
    [conversation] = await db
      .insert(schema.conversations)
      .values({ clinicId: clinic.id, phone, patientId: patient?.id ?? null })
      .returning();
  }
  const conversationId = conversation.id;
  // Idioma: el del mensaje si se reconoce; si no ("ok", "ACEPTO", una hora), el que ya traía la conversación.
  let lang: Locale = isLocale(conversation.locale) ? conversation.locale : "es";
  const detected = detectLanguage(text);
  if (detected && detected !== lang) {
    lang = detected;
    await db.update(schema.conversations).set({ locale: lang }).where(eq(schema.conversations.id, conversation.id));
  }
  const ct = ceciText(lang);
  const replies: string[] = [];
  const reply = async (body: string) => {
    replies.push(body);
    await saveMessage(conversationId, "asistente", body);
  };

  await saveMessage(conversationId, "paciente", text, params.externalId);

  // 0. Cuenta sin pagar o vencida: se guarda el mensaje, pero la asistente no responde.
  if (!isClinicActive(clinic)) {
    await logEvent(clinic.id, conversationId, "error", "cuenta_inactiva", text, clinic.accessStatus);
    return { conversationId, replies, status: conversation.status };
  }

  // Número autorizado del doctor o la secretaria: modo asistente del doctor (sin reglas de pacientes).
  const [contact] = await db
    .select()
    .from(schema.clinicContacts)
    .where(and(eq(schema.clinicContacts.clinicId, clinic.id), eq(schema.clinicContacts.phone, phone), eq(schema.clinicContacts.active, true)))
    .limit(1);
  if (contact) {
    const overDoctor = assistantConfigured() ? await withinAiLimits(clinic.id, phone, now) : null;
    if (overDoctor) {
      await logEvent(clinic.id, conversationId, "error", "limite_ia", text, overDoctor);
      await reply(ct.error);
      return { conversationId, replies, status: conversation.status };
    }
    const answers = assistantConfigured()
      ? await handleDoctorMessage(clinic, contact, conversationId, text)
      : [ct.noAiKey];
    for (const a of answers) await reply(a);
    return { conversationId, replies, status: conversation.status };
  }

  // 1. Si una persona tomó la conversación, la IA no responde.
  if (conversation.status === "tomada_por_humano" || !clinic.assistantEnabled) {
    return { conversationId, replies, status: conversation.status };
  }

  // 2. Urgencias: mensaje fijo, sin pasar por el modelo.
  const urgency = detectUrgency(text);
  if (urgency) {
    await db
      .update(schema.conversations)
      .set({ status: "urgente", handoffReason: "urgencia", handedOffAt: now })
      .where(eq(schema.conversations.id, conversationId));
    await logEvent(clinic.id, conversationId, "urgencia", "deteccion_previa", text, urgency);
    await reply(ct.urgency);
    await saveMessage(conversationId, "sistema", "Pasada al doctor (posible urgencia). Ya se le avisó.");
    await notifyClinic(clinic.id, { title: "Posible urgencia", body: "Un paciente escribió algo que puede ser urgente. Revísalo ya.", url: "/panel/conversaciones", tag: `urgencia-${conversationId}` });
    return { conversationId, replies, status: "urgente" };
  }

  // 3. Autorización de datos: si respondió ACEPTO a la solicitud, se registra.
  if (isConsentAcceptance(text) && !patient?.dataConsentAt) {
    const consent = { dataConsentAt: now, dataConsentSource: "whatsapp" as const, dataConsentVersion: DATA_CONSENT_VERSION };
    if (patient) {
      [patient] = await db.update(schema.patients).set(consent).where(eq(schema.patients.id, patient.id)).returning();
    } else {
      [patient] = await db
        .insert(schema.patients)
        .values({ clinicId: clinic.id, name: `WhatsApp ${phone.slice(-4)}`, phone, referral: "whatsapp", ...consent })
        .returning();
      await db.update(schema.conversations).set({ patientId: patient.id }).where(eq(schema.conversations.id, conversationId));
    }
    await logEvent(clinic.id, conversationId, "autorizacion", "acepto", text, DATA_CONSENT_VERSION);
    await reply(ct.consentAccepted);
    await saveMessage(conversationId, "sistema", "El paciente aceptó la autorización de datos.");
  }

  // 4. Modelo.
  if (!assistantConfigured()) {
    await logEvent(clinic.id, conversationId, "error", "sin_api_key", text, "Falta ANTHROPIC_API_KEY");
    if (!replies.length) {
      await db
        .update(schema.conversations)
        .set({ status: "pasada_a_doctor", handoffReason: "otra", handedOffAt: now })
        .where(eq(schema.conversations.id, conversationId));
      await reply(ct.error);
    }
    return { conversationId, replies, status: "pasada_a_doctor" };
  }

  const over = await withinAiLimits(clinic.id, phone, now);
  if (over) {
    await logEvent(clinic.id, conversationId, "error", "limite_ia", text, over);
    if (conversation.status === "ia") {
      await db
        .update(schema.conversations)
        .set({ status: "pasada_a_doctor", handoffReason: "otra", handedOffAt: now })
        .where(eq(schema.conversations.id, conversationId));
      await saveMessage(conversationId, "sistema", "Pasada al doctor: se alcanzó el límite de respuestas de la IA.");
      // Una sola vez por conversación: solo al pasar de "ia" a "pasada_a_doctor".
      await notifyClinic(clinic.id, {
        title: "Ceci te pasó una conversación",
        body: "Se alcanzó el límite de respuestas de la IA. Respóndele al paciente desde Conversaciones.",
        url: "/panel/conversaciones",
        tag: `pase-${conversationId}`,
      });
    }
    if (!replies.length) await reply(handoffText("otra", lang));
    return { conversationId, replies, status: "pasada_a_doctor" };
  }

  const [services, hours, faqs, history] = await Promise.all([
    db.select().from(schema.services).where(eq(schema.services.clinicId, clinic.id)),
    db.select().from(schema.workingHours).where(eq(schema.workingHours.clinicId, clinic.id)),
    db.select().from(schema.faqs).where(eq(schema.faqs.clinicId, clinic.id)).orderBy(asc(schema.faqs.createdAt)),
    db
      .select({ role: schema.messages.role, body: schema.messages.body })
      .from(schema.messages)
      .where(eq(schema.messages.conversationId, conversationId))
      .orderBy(desc(schema.messages.createdAt))
      .limit(HISTORY_LIMIT),
  ]);

  const rows = history.reverse();
  const patientMessages = rows.filter((r) => r.role === "paciente").map((r) => r.body);
  const system = buildSystemPrompt(clinic, services, hours, faqs, patient ?? null, now, patientMessages, lang);
  const messages = toModelMessages(rows);
  const ctx: ToolContext = { clinic, services, conversationId, phone, patient: patient ?? null, now };
  const effects: ToolEffects = {};
  const client = new Anthropic();
  let finalText = "";
  // Lo que se hizo en este turno. Se guarda como nota para que los turnos siguientes
  // (que solo reciben texto) sepan qué ya pasó, y para que el doctor lo vea en el panel.
  const actionNotes: string[] = [];
  let validationErrors = 0;

  try {
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 4000,
        system,
        messages,
        tools: TOOLS,
        tool_choice: { type: "auto" },
        // Conversación de chat: poco razonamiento, respuestas rápidas.
        output_config: { effort: "low" },
        ...(SUPPORTS_FALLBACK ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      });
      await recordUsage(clinic.id, conversationId, MODEL, response.usage);

      if (response.stop_reason === "refusal") {
        await logEvent(clinic.id, conversationId, "modelo", "refusal", text, JSON.stringify(response.stop_details ?? null));
        effects.handoff = { reason: "otra", summary: "La IA no pudo responder este mensaje." };
        break;
      }

      // Dentro del turno se reenvía el contenido completo (con razonamiento) sin modificarlo.
      messages.push({ role: "assistant", content: response.content });
      const toolUses = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      finalText = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();

      if (response.stop_reason !== "tool_use" || toolUses.length === 0) break;

      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const tu of toolUses) {
        let result: { content: string; isError?: boolean };
        try {
          result = await runTool(tu.name, tu.input, ctx, effects);
        } catch (err) {
          result = { content: JSON.stringify({ error: "ERROR_INTERNO" }), isError: true };
          await logEvent(clinic.id, conversationId, "error", tu.name, JSON.stringify(tu.input), String(err));
        }
        await logEvent(clinic.id, conversationId, "herramienta", tu.name, JSON.stringify(tu.input), result.content);
        const note = !result.isError ? actionNote(tu.name, result.content) : null;
        if (note) actionNotes.push(note);
        results.push({ type: "tool_result", tool_use_id: tu.id, content: result.content, is_error: result.isError });
        if (result.isError && VALIDATION_ERRORS.has(errorCode(result.content))) validationErrors++;
      }
      messages.push({ role: "user", content: results });
      if (validationErrors >= 2 && !effects.handoff) {
        effects.handoff = { reason: "otra", summary: "La IA no logró completar la solicitud (datos inválidos dos veces)." };
      }
      // Un pase al doctor termina el turno: el texto lo pone el sistema.
      if (effects.handoff) break;
    }
  } catch (err) {
    await logEvent(clinic.id, conversationId, "error", "api", text, err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : String(err));
    effects.handoff = { reason: "otra", summary: "Error técnico al responder." };
    finalText = "";
  }

  for (const note of actionNotes) await saveMessage(conversationId, "sistema", note);

  if (effects.handoff) {
    const { reason, summary } = effects.handoff;
    await saveMessage(conversationId, "sistema", `Pasada al doctor (${HANDOFF_NOTE[reason]}): ${summary} Ya no hay que volver a pasarla.`);
    await db
      .update(schema.conversations)
      .set({ status: reason === "urgencia" ? "urgente" : "pasada_a_doctor", handoffReason: reason, handedOffAt: now })
      .where(eq(schema.conversations.id, conversationId));
    await logEvent(clinic.id, conversationId, "pase_doctor", reason, text, summary);
    await notifyClinic(clinic.id, {
      title: reason === "urgencia" ? "Posible urgencia" : "Ceci te pasó una conversación",
      body: `Motivo: ${HANDOFF_NOTE[reason]}. Respóndele al paciente desde Conversaciones.`,
      url: "/panel/conversaciones",
      tag: `pase-${conversationId}`,
    });
    await reply(summary === "Error técnico al responder." ? ct.error : handoffText(reason, lang));
  } else {
    if (finalText) await reply(finalText);
    if (effects.requestConsent) await reply(ct.consentRequest(clinic.name, `${appUrl()}/privacidad`));
  }

  const [updated] = await db.select({ status: schema.conversations.status }).from(schema.conversations).where(eq(schema.conversations.id, conversationId));
  return { conversationId, replies, status: updated.status };
}
