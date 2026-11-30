import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { and, asc, eq, gte, ne } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { manageUrl, newManageToken } from "@/lib/tokens";
import type { Clinic, Patient, Service } from "@/db/schema";
import { getAvailableSlots, isBookable, isSlotClash } from "@/lib/availability";
import { audit } from "@/lib/audit";
import { slotFreed } from "@/lib/waitlist-notify";
import { formatCop } from "@/lib/format";
import { addDays, formatLongDate, formatShortDate, formatTime12, isValidDateStr, isValidTimeStr, localDateStr, localTimeStr } from "@/lib/time";
import { notifyClinic } from "@/lib/push";

/**
 * Herramientas que el modelo puede pedir. El modelo nunca escribe en la base de datos:
 * cada herramienta valida (horario libre, que la cita sea de este paciente, autorización)
 * y devuelve un resultado en texto que el modelo usa para responder.
 */

type HandoffReason = "medica" | "urgencia" | "pedido_paciente" | "otra";

export type ToolContext = {
  clinic: Clinic;
  services: Service[];
  conversationId: string;
  phone: string;
  patient: Patient | null;
  now: Date;
};

/** Efectos que el motor aplica después del turno (mensajes fijos). */
export type ToolEffects = {
  handoff?: { reason: HandoffReason; summary: string };
  requestConsent?: boolean;
  patient?: Patient | null;
};

const obj = (properties: Record<string, unknown>) => ({
  type: "object" as const,
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

const str = (description: string) => ({ type: "string", description });
const nullableStr = (description: string) => ({ type: ["string", "null"], description });
const franja = { type: "string", enum: ["manana", "tarde", "cualquiera"], description: "Franja que prefiere el paciente." };

export const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "buscar_horarios",
    description:
      "Busca horarios libres reales para un tipo de consulta. Úsala siempre antes de ofrecer horas: nunca inventes horarios. Devuelve hasta 6 opciones; ofrécele al paciente máximo 3.",
    strict: true,
    input_schema: obj({
      servicio_id: str("Id del tipo de consulta (de la lista de consultas)."),
      fecha_desde: nullableStr("Fecha YYYY-MM-DD desde la que buscar, o null para desde hoy."),
      franja,
    }),
  },
  {
    name: "crear_cita",
    description:
      "Agenda una cita en un horario que salió de buscar_horarios y que el paciente eligió. Pide antes el nombre completo. Si el paciente no ha autorizado el tratamiento de datos, no agenda: el sistema le enviará la solicitud de autorización.",
    strict: true,
    input_schema: obj({
      servicio_id: str("Id del tipo de consulta."),
      fecha: str("Fecha YYYY-MM-DD."),
      hora: str("Hora HH:MM en formato 24 horas."),
      nombre_completo: str("Nombre y apellido del paciente."),
    }),
  },
  {
    name: "mis_citas",
    description: "Lista las próximas citas de ESTE paciente (identificado por su número de WhatsApp). Úsala antes de cambiar o cancelar.",
    strict: true,
    input_schema: obj({}),
  },
  {
    name: "cambiar_cita",
    description: "Mueve una cita de este paciente a otro horario libre (sácalo antes con buscar_horarios).",
    strict: true,
    input_schema: obj({
      cita_id: str("Id de la cita (de mis_citas)."),
      fecha: str("Nueva fecha YYYY-MM-DD."),
      hora: str("Nueva hora HH:MM en formato 24 horas."),
    }),
  },
  {
    name: "cancelar_cita",
    description: "Cancela una cita de este paciente. Confirma con el paciente antes de llamarla.",
    strict: true,
    input_schema: obj({ cita_id: str("Id de la cita (de mis_citas).") }),
  },
  {
    name: "agregar_lista_espera",
    description: "Anota al paciente en la lista de espera para avisarle si se libera un espacio.",
    strict: true,
    input_schema: obj({
      servicio_id: nullableStr("Id del tipo de consulta, o null si no lo dijo."),
      fecha: nullableStr("Fecha YYYY-MM-DD que pidió, o null."),
      franja,
      detalle: str("Lo que pidió el paciente en sus palabras, corto."),
    }),
  },
  {
    name: "pasar_a_doctor",
    description:
      "Pasa la conversación al doctor. Úsala SIEMPRE que el paciente pregunte algo médico (síntomas, medicamentos, exámenes, si algo es grave), cuando pida hablar con el doctor, cuando no sepas la respuesta o no estés segura. El sistema enviará el mensaje correspondiente; no escribas tú la respuesta a la pregunta médica.",
    strict: true,
    input_schema: obj({
      motivo: { type: "string", enum: ["medica", "urgencia", "pedido_paciente", "otra"] },
      resumen: str("Resumen de una línea de lo que necesita el paciente, para el doctor."),
    }),
  },
];

function serviceById(ctx: ToolContext, id: string | null) {
  return ctx.services.find((s) => s.id === id && s.active) ?? null;
}

async function ensurePatient(ctx: ToolContext, effects: ToolEffects, name: string) {
  const db = await getDb();
  const current = effects.patient ?? ctx.patient;
  if (current) {
    if (name && current.name !== name && current.name.startsWith("WhatsApp")) {
      const [updated] = await db.update(schema.patients).set({ name }).where(eq(schema.patients.id, current.id)).returning();
      effects.patient = updated;
      return updated;
    }
    return current;
  }
  const [created] = await db
    .insert(schema.patients)
    .values({ clinicId: ctx.clinic.id, name: name || `WhatsApp ${ctx.phone.slice(-4)}`, phone: ctx.phone, referral: "whatsapp" })
    .returning();
  await db.update(schema.conversations).set({ patientId: created.id }).where(eq(schema.conversations.id, ctx.conversationId));
  effects.patient = created;
  return created;
}

function hasConsent(ctx: ToolContext, effects: ToolEffects) {
  return Boolean((effects.patient ?? ctx.patient)?.dataConsentAt);
}

const json = (v: unknown) => JSON.stringify(v);

export async function runTool(name: string, rawInput: unknown, ctx: ToolContext, effects: ToolEffects): Promise<{ content: string; isError?: boolean }> {
  const input = (rawInput ?? {}) as Record<string, string | null>;
  const db = await getDb();
  const tz = ctx.clinic.timezone;

  switch (name) {
    case "buscar_horarios": {
      const service = serviceById(ctx, input.servicio_id);
      if (!service) return { content: json({ error: "SERVICIO_NO_EXISTE" }), isError: true };
      const today = localDateStr(ctx.now, tz);
      let from = input.fecha_desde && isValidDateStr(input.fecha_desde) && input.fecha_desde > today ? input.fecha_desde : today;
      const options: { fecha: string; hora: string; texto: string }[] = [];
      for (let i = 0; i < 21 && options.length < 6; i++) {
        const slots = await getAvailableSlots(ctx.clinic, from, service.durationMin, ctx.now);
        const filtered = slots.filter((s) => (input.franja === "manana" ? s < "12:00" : input.franja === "tarde" ? s >= "12:00" : true));
        // Pocas por día, repartidas, para dar variedad.
        const step = Math.max(1, Math.floor(filtered.length / 3));
        for (let j = 0; j < filtered.length && options.length < 6; j += step) {
          options.push({ fecha: from, hora: filtered[j], texto: `${formatLongDate(from)} a las ${formatTime12(filtered[j])}` });
          if (options.filter((o) => o.fecha === from).length >= 3) break;
        }
        from = addDays(from, 1);
      }
      return { content: json({ servicio: service.name, duracion_min: service.durationMin, opciones: options }) };
    }

    case "crear_cita": {
      const service = serviceById(ctx, input.servicio_id);
      if (!service) return { content: json({ error: "SERVICIO_NO_EXISTE" }), isError: true };
      if (!isValidDateStr(input.fecha) || !isValidTimeStr(input.hora)) return { content: json({ error: "FECHA_U_HORA_INVALIDA" }), isError: true };
      const patient = await ensurePatient(ctx, effects, (input.nombre_completo ?? "").trim());
      if (!hasConsent(ctx, effects)) {
        effects.requestConsent = true;
        if (!patient.dataConsentRequestedAt) {
          await db.update(schema.patients).set({ dataConsentRequestedAt: ctx.now }).where(eq(schema.patients.id, patient.id));
        }
        return {
          content: json({
            error: "SIN_AUTORIZACION",
            instruccion:
              "No agendes todavía. Dile en una frase que para reservar necesitas su autorización y que se la envías en el siguiente mensaje. El sistema la envía solo. Cuando acepte, vuelve a llamar crear_cita con el mismo horario.",
          }),
          isError: true,
        };
      }
      const check = await isBookable(ctx.clinic, input.fecha, input.hora, service.durationMin, undefined, ctx.now);
      if (!check.ok) return { content: json({ error: check.reason, instruccion: "Ese horario ya no está disponible. Busca otros con buscar_horarios." }), isError: true };
      const taken = { content: json({ error: "OCUPADO", instruccion: "Ese horario ya no está disponible. Busca otros con buscar_horarios." }), isError: true };
      let appt: { id: string; manageToken: string | null };
      try {
        [appt] = await db
          .insert(schema.appointments)
          .values({
            clinicId: ctx.clinic.id,
            patientId: patient.id,
            serviceId: service.id,
            startsAt: check.startsAt,
            endsAt: check.endsAt,
            status: "confirmada",
            source: "whatsapp",
            priceCop: service.priceCop,
            manageToken: newManageToken(),
          })
          .returning({ id: schema.appointments.id, manageToken: schema.appointments.manageToken });
      } catch (err) {
        if (isSlotClash(err)) return taken;
        throw err;
      }
      await audit({ clinicId: ctx.clinic.id, actor: { type: "ceci" }, action: "cita.crear", module: "ceci", resource: { type: "cita", id: appt.id }, detail: { startsAt: check.startsAt, conversationId: ctx.conversationId } });
      await notifyClinic(ctx.clinic.id, {
        title: "Nueva cita por WhatsApp",
        body: `Ceci agendó: ${service.name}, ${formatShortDate(input.fecha!)} a las ${formatTime12(input.hora!)}`,
        url: "/panel/agenda",
      });
      return {
        content: json({
          ok: true,
          cita_id: appt.id,
          resumen: `${service.name}, ${formatLongDate(input.fecha)} a las ${formatTime12(input.hora)}`,
          direccion: [ctx.clinic.address, ctx.clinic.city].filter(Boolean).join(", ") || "(sin dirección registrada)",
          precio: formatCop(service.priceCop),
          link_para_cambiar_o_cancelar: appt.manageToken ? manageUrl(appt.manageToken) : null,
        }),
      };
    }

    case "mis_citas": {
      const patient = effects.patient ?? ctx.patient;
      if (!patient) return { content: json({ citas: [] }) };
      const rows = await db
        .select({ id: schema.appointments.id, startsAt: schema.appointments.startsAt, status: schema.appointments.status, service: schema.services.name })
        .from(schema.appointments)
        .leftJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
        .where(
          and(
            eq(schema.appointments.clinicId, ctx.clinic.id),
            eq(schema.appointments.patientId, patient.id),
            ne(schema.appointments.status, "cancelada"),
            gte(schema.appointments.startsAt, ctx.now),
          ),
        )
        .orderBy(asc(schema.appointments.startsAt));
      return {
        content: json({
          citas: rows.map((r) => ({
            cita_id: r.id,
            consulta: r.service ?? "Consulta",
            texto: `${formatLongDate(localDateStr(r.startsAt, tz))} a las ${formatTime12(localTimeStr(r.startsAt, tz))}`,
            estado: r.status,
          })),
        }),
      };
    }

    case "cambiar_cita":
    case "cancelar_cita": {
      const patient = effects.patient ?? ctx.patient;
      if (!patient) return { content: json({ error: "PACIENTE_SIN_CITAS" }), isError: true };
      const [appt] = await db
        .select()
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.id, String(input.cita_id ?? "")),
            eq(schema.appointments.clinicId, ctx.clinic.id),
            eq(schema.appointments.patientId, patient.id),
          ),
        )
        .limit(1);
      if (!appt || appt.status === "cancelada") return { content: json({ error: "CITA_NO_ENCONTRADA" }), isError: true };

      if (name === "cancelar_cita") {
        await db.update(schema.appointments).set({ status: "cancelada" }).where(eq(schema.appointments.id, appt.id));
        await audit({ clinicId: ctx.clinic.id, actor: { type: "ceci" }, action: "cita.cancelar", module: "ceci", resource: { type: "cita", id: appt.id }, detail: { conversationId: ctx.conversationId } });
        await slotFreed(ctx.clinic, appt, ctx.now);
        return { content: json({ ok: true, cancelada: `${formatLongDate(localDateStr(appt.startsAt, tz))} a las ${formatTime12(localTimeStr(appt.startsAt, tz))}` }) };
      }

      if (!isValidDateStr(input.fecha) || !isValidTimeStr(input.hora)) return { content: json({ error: "FECHA_U_HORA_INVALIDA" }), isError: true };
      const duration = Math.round((appt.endsAt.getTime() - appt.startsAt.getTime()) / 60_000);
      const check = await isBookable(ctx.clinic, input.fecha, input.hora, duration, appt.id, ctx.now);
      if (!check.ok) return { content: json({ error: check.reason, instruccion: "Ese horario no está disponible. Busca otros con buscar_horarios." }), isError: true };
      try {
        await db
          .update(schema.appointments)
          .set({ startsAt: check.startsAt, endsAt: check.endsAt, status: "confirmada" })
          .where(eq(schema.appointments.id, appt.id));
      } catch (err) {
        if (isSlotClash(err)) return { content: json({ error: "OCUPADO", instruccion: "Ese horario no está disponible. Busca otros con buscar_horarios." }), isError: true };
        throw err;
      }
      await audit({ clinicId: ctx.clinic.id, actor: { type: "ceci" }, action: "cita.reprogramar", module: "ceci", resource: { type: "cita", id: appt.id }, detail: { antes: appt.startsAt, despues: check.startsAt, conversationId: ctx.conversationId } });
      await slotFreed(ctx.clinic, appt, ctx.now);
      return { content: json({ ok: true, nueva: `${formatLongDate(input.fecha)} a las ${formatTime12(input.hora)}` }) };
    }

    case "agregar_lista_espera": {
      const patient = await ensurePatient(ctx, effects, "");
      if (!hasConsent(ctx, effects)) {
        effects.requestConsent = true;
        return {
          content: json({ error: "SIN_AUTORIZACION", instruccion: "Dile que para anotarlo necesitas su autorización y que se la envías en el siguiente mensaje." }),
          isError: true,
        };
      }
      const service = input.servicio_id ? serviceById(ctx, input.servicio_id) : null;
      await db.insert(schema.waitlist).values({
        clinicId: ctx.clinic.id,
        patientId: patient.id,
        serviceId: service?.id ?? null,
        preferredDate: input.fecha && isValidDateStr(input.fecha) ? input.fecha : null,
        preferredSlot: (input.franja as "manana" | "tarde" | "cualquiera") ?? "cualquiera",
        preference: String(input.detalle ?? "").slice(0, 300),
      });
      return { content: json({ ok: true }) };
    }

    case "pasar_a_doctor": {
      const reason = (["medica", "urgencia", "pedido_paciente", "otra"] as const).includes(input.motivo as HandoffReason)
        ? (input.motivo as HandoffReason)
        : "otra";
      effects.handoff = { reason, summary: String(input.resumen ?? "").slice(0, 300) };
      return { content: json({ ok: true, instruccion: "El sistema envía el mensaje al paciente. No agregues nada más." }) };
    }

    default:
      return { content: json({ error: "HERRAMIENTA_DESCONOCIDA" }), isError: true };
  }
}
