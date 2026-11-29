import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { and, asc, count, desc, eq, gte, inArray, lt, ne, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Clinic } from "@/db/schema";
import { formatMoney } from "@/lib/format";
import { addDays, formatLongDate, formatTime12, isValidDateStr, isValidTimeStr, localDateStr, localTimeStr, zonedToUtc } from "@/lib/time";
import { AI_MODEL as MODEL, SUPPORTS_FALLBACK } from "./model";
import { recordUsage } from "./usage";

/**
 * Ceci con el doctor (la misma asistente, que con él habla de tú). Solo responde a los números autorizados del consultorio
 * (clinic_contacts). Puede leer la agenda con nombres de pacientes porque habla con el doctor
 * o su secretaria. Antes de cambiar algo, pide confirmación.
 */

const MAX_ROUNDS = 6;

type Contact = typeof schema.clinicContacts.$inferSelect;

const obj = (properties: Record<string, unknown>) => ({ type: "object" as const, properties, required: Object.keys(properties), additionalProperties: false });
const str = (description: string) => ({ type: "string", description });

const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "agenda",
    description: "Lista las citas de un día (no canceladas) con hora, paciente, consulta y si confirmó.",
    strict: true,
    input_schema: obj({ fecha: str("Fecha YYYY-MM-DD.") }),
  },
  {
    name: "pendientes",
    description: "Lo que necesita atención: citas próximas sin confirmar y conversaciones de WhatsApp urgentes o pasadas al doctor.",
    strict: true,
    input_schema: obj({}),
  },
  {
    name: "resumen",
    description: "Números de los últimos 7 días: citas, inasistencias, citas agendadas en línea y plata recuperada con la lista de espera.",
    strict: true,
    input_schema: obj({}),
  },
  {
    name: "bloquear_horario",
    description:
      "Bloquea un rango (vacaciones, congreso, una tarde). Llámala PRIMERO con confirmado=false: devuelve qué citas quedarían afectadas. Cuéntaselo al doctor y pregúntale si confirma. Solo cuando el doctor diga que sí, llámala de nuevo con confirmado=true.",
    strict: true,
    input_schema: obj({
      desde_fecha: str("YYYY-MM-DD"),
      desde_hora: str("HH:MM, 24 h"),
      hasta_fecha: str("YYYY-MM-DD"),
      hasta_hora: str("HH:MM, 24 h"),
      motivo: str("Motivo corto."),
      confirmado: { type: "boolean", description: "false para revisar, true cuando el doctor ya confirmó." },
    }),
  },
];

async function runDoctorTool(name: string, raw: unknown, clinic: Clinic, now: Date): Promise<{ content: string; isError?: boolean }> {
  const input = (raw ?? {}) as Record<string, string | boolean>;
  const db = await getDb();
  const tz = clinic.timezone;
  const json = (v: unknown) => JSON.stringify(v);

  if (name === "agenda") {
    const fecha = String(input.fecha);
    if (!isValidDateStr(fecha)) return { content: json({ error: "FECHA_INVALIDA" }), isError: true };
    const rows = await db
      .select({ startsAt: schema.appointments.startsAt, status: schema.appointments.status, patient: schema.patients.name, service: schema.services.name })
      .from(schema.appointments)
      .innerJoin(schema.patients, eq(schema.appointments.patientId, schema.patients.id))
      .leftJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
      .where(
        and(
          eq(schema.appointments.clinicId, clinic.id),
          ne(schema.appointments.status, "cancelada"),
          gte(schema.appointments.startsAt, zonedToUtc(fecha, "00:00", tz)),
          lt(schema.appointments.startsAt, zonedToUtc(addDays(fecha, 1), "00:00", tz)),
        ),
      )
      .orderBy(asc(schema.appointments.startsAt));
    return {
      content: json({
        dia: formatLongDate(fecha),
        citas: rows.map((r) => ({ hora: formatTime12(localTimeStr(r.startsAt, tz)), paciente: r.patient, consulta: r.service ?? "Consulta", estado: r.status })),
      }),
    };
  }

  if (name === "pendientes") {
    const [unconfirmed, convs] = await Promise.all([
      db
        .select({ startsAt: schema.appointments.startsAt, patient: schema.patients.name })
        .from(schema.appointments)
        .innerJoin(schema.patients, eq(schema.appointments.patientId, schema.patients.id))
        .where(and(eq(schema.appointments.clinicId, clinic.id), eq(schema.appointments.status, "pendiente"), gte(schema.appointments.startsAt, now)))
        .orderBy(asc(schema.appointments.startsAt))
        .limit(15),
      db
        .select({ status: schema.conversations.status, reason: schema.conversations.handoffReason, patient: schema.patients.name, phone: schema.conversations.phone })
        .from(schema.conversations)
        .leftJoin(schema.patients, eq(schema.conversations.patientId, schema.patients.id))
        .where(and(eq(schema.conversations.clinicId, clinic.id), or(eq(schema.conversations.status, "urgente"), eq(schema.conversations.status, "pasada_a_doctor"))))
        .orderBy(desc(schema.conversations.lastMessageAt))
        .limit(10),
    ]);
    return {
      content: json({
        citas_sin_confirmar: unconfirmed.map((u) => ({ paciente: u.patient, cuando: `${formatLongDate(localDateStr(u.startsAt, tz))} ${formatTime12(localTimeStr(u.startsAt, tz))}` })),
        conversaciones: convs.map((c) => ({ paciente: c.patient ?? c.phone, estado: c.status, motivo: c.reason })),
      }),
    };
  }

  if (name === "resumen") {
    const since = new Date(now.getTime() - 7 * 86_400_000);
    const [byStatus, online, recovered] = await Promise.all([
      db
        .select({ status: schema.appointments.status, n: count() })
        .from(schema.appointments)
        .where(and(eq(schema.appointments.clinicId, clinic.id), gte(schema.appointments.startsAt, since), lt(schema.appointments.startsAt, now)))
        .groupBy(schema.appointments.status),
      db
        .select({ n: count() })
        .from(schema.appointments)
        .where(and(eq(schema.appointments.clinicId, clinic.id), gte(schema.appointments.createdAt, since), ne(schema.appointments.source, "panel"))),
      db
        .select({ total: sql<number>`coalesce(sum(${schema.appointments.priceCop}), 0)`.mapWith(Number) })
        .from(schema.appointments)
        .where(and(eq(schema.appointments.clinicId, clinic.id), eq(schema.appointments.recovered, true), gte(schema.appointments.createdAt, since), ne(schema.appointments.status, "cancelada"))),
    ]);
    const get = (s: string) => byStatus.find((r) => r.status === s)?.n ?? 0;
    return {
      content: json({
        atendidas: get("completada"),
        no_asistieron: get("no_asistio"),
        canceladas: get("cancelada"),
        agendadas_en_linea: online[0].n,
        plata_recuperada: formatMoney(recovered[0].total),
      }),
    };
  }

  if (name === "bloquear_horario") {
    const { desde_fecha, desde_hora, hasta_fecha, hasta_hora } = input as Record<string, string>;
    if (![desde_fecha, hasta_fecha].every(isValidDateStr) || ![desde_hora, hasta_hora].every(isValidTimeStr)) {
      return { content: json({ error: "FECHA_U_HORA_INVALIDA" }), isError: true };
    }
    const startsAt = zonedToUtc(desde_fecha, desde_hora, tz);
    const endsAt = zonedToUtc(hasta_fecha, hasta_hora, tz);
    if (endsAt <= startsAt) return { content: json({ error: "RANGO_INVALIDO" }), isError: true };
    const affected = await db
      .select({ startsAt: schema.appointments.startsAt, patient: schema.patients.name })
      .from(schema.appointments)
      .innerJoin(schema.patients, eq(schema.appointments.patientId, schema.patients.id))
      .where(
        and(
          eq(schema.appointments.clinicId, clinic.id),
          inArray(schema.appointments.status, ["pendiente", "confirmada"]),
          lt(schema.appointments.startsAt, endsAt),
          sql`${schema.appointments.endsAt} > ${startsAt}`,
        ),
      );
    const list = affected.map((a) => ({ paciente: a.patient, cuando: `${formatLongDate(localDateStr(a.startsAt, tz))} ${formatTime12(localTimeStr(a.startsAt, tz))}` }));
    if (input.confirmado !== true) {
      return { content: json({ revisión: true, citas_afectadas: list, instruccion: "Pregúntale al doctor si confirma el bloqueo. No lo hagas hasta que diga que sí." }) };
    }
    await db.insert(schema.timeOff).values({ clinicId: clinic.id, startsAt, endsAt, reason: String(input.motivo ?? "").slice(0, 120) });
    return {
      content: json({
        ok: true,
        bloqueado: `${formatLongDate(desde_fecha)} ${formatTime12(desde_hora)} a ${formatLongDate(hasta_fecha)} ${formatTime12(hasta_hora)}`,
        citas_afectadas: list,
        nota: list.length ? "Esas citas siguen agendadas: el consultorio debe reprogramarlas." : "No había citas en ese rango.",
      }),
    };
  }

  return { content: json({ error: "HERRAMIENTA_DESCONOCIDA" }), isError: true };
}

function systemPrompt(clinic: Clinic, contact: Contact, now: Date) {
  const tz = clinic.timezone;
  const today = localDateStr(now, tz);
  return `Eres ${clinic.assistantName}, la asistente virtual de ${clinic.doctorName} en ${clinic.name}: la misma que atiende a los pacientes. Ahora hablas con ${contact.name} (${contact.role === "doctor" ? "el doctor" : "la secretaria"}), por WhatsApp. Con el equipo del consultorio hablas siempre de tú, nunca de usted ("¿Lo bloqueo?", "tienes 3 citas", "si me dices que sí").

- Responde en el idioma en que te escriban (español, inglés o francés).
- Responde corto y claro, como una secretaria de confianza. Usa las herramientas para cualquier dato: nunca inventes citas ni números.
- Para bloquear horarios, primero revisa con bloquear_horario(confirmado=false), cuéntale qué citas se afectan y pide confirmación. Solo con un sí explícito, ejecútalo con confirmado=true.
- No puedes borrar citas ni cambiar precios por aquí; si te lo piden, di que se hace desde el panel.
- Hoy es ${formatLongDate(today)} (${today}), hora ${localTimeStr(now, tz)}. "Mañana" es ${addDays(today, 1)}.`;
}

/** Procesa un mensaje del doctor o la secretaria. Devuelve las respuestas a enviar. */
export async function handleDoctorMessage(clinic: Clinic, contact: Contact, conversationId: string, text: string): Promise<string[]> {
  const db = await getDb();
  const now = new Date();
  const history = await db
    .select({ role: schema.messages.role, body: schema.messages.body })
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, conversationId))
    .orderBy(desc(schema.messages.createdAt))
    .limit(20);
  const messages: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of history.reverse()) {
    if (m.role === "paciente") messages.push({ role: "user", content: m.body });
    else if (m.role === "asistente" && messages.length) messages.push({ role: "assistant", content: m.body });
  }
  if (!messages.length || messages[messages.length - 1].role !== "user") messages.push({ role: "user", content: text });

  const client = new Anthropic();
  const system = systemPrompt(clinic, contact, now);
  let finalText = "";
  try {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 4000,
        system,
        messages,
        tools: TOOLS,
        tool_choice: { type: "auto" },
        output_config: { effort: "low" },
        ...(SUPPORTS_FALLBACK ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      });
      await recordUsage(clinic.id, conversationId, MODEL, response.usage);
      if (response.stop_reason === "refusal") return ["No pude procesar eso. Revísalo desde el panel, por favor."];
      messages.push({ role: "assistant", content: response.content });
      finalText = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      const uses = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      if (response.stop_reason !== "tool_use" || !uses.length) break;
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const u of uses) {
        const r = await runDoctorTool(u.name, u.input, clinic, now).catch(() => ({ content: '{"error":"ERROR_INTERNO"}', isError: true }));
        await db.insert(schema.assistantEvents).values({ clinicId: clinic.id, conversationId, kind: "herramienta", name: `doctor:${u.name}`, input: JSON.stringify(u.input).slice(0, 4000), output: r.content.slice(0, 4000) });
        results.push({ type: "tool_result", tool_use_id: u.id, content: r.content, is_error: r.isError });
      }
      messages.push({ role: "user", content: results });
    }
  } catch (err) {
    await db.insert(schema.assistantEvents).values({ clinicId: clinic.id, conversationId, kind: "error", name: "doctor:api", input: text, output: String(err).slice(0, 4000) });
    return ["En este momento no puedo responderte. Intenta de nuevo en un rato o revisa el panel."];
  }
  return finalText ? [finalText] : [];
}
