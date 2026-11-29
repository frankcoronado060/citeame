import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

type Usage = {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
};

/**
 * Precio por millón de tokens en US$. Por defecto, el publicado para Haiku 5.5 en la auditoría
 * (entrada 0,10 / salida 0,50). Si se cambia de modelo, se ajusta con estas variables.
 */
const PRICE_IN = Number(process.env.CITEAME_AI_PRICE_IN_PER_M ?? 0.1);
const PRICE_OUT = Number(process.env.CITEAME_AI_PRICE_OUT_PER_M ?? 0.5);

/** Guarda los tokens reales de una llamada al modelo (sin el texto de la conversación). */
export async function recordUsage(clinicId: string, conversationId: string | null, model: string, usage: Usage | undefined) {
  if (!usage) return;
  try {
    const db = await getDb();
    const data = {
      model,
      in: usage.input_tokens ?? 0,
      out: usage.output_tokens ?? 0,
      cacheRead: usage.cache_read_input_tokens ?? 0,
      cacheWrite: usage.cache_creation_input_tokens ?? 0,
    };
    await db.insert(schema.assistantEvents).values({ clinicId, conversationId, kind: "modelo", name: "uso", output: JSON.stringify(data) });
  } catch (err) {
    console.error("No se pudo guardar el consumo de IA", err);
  }
}

/** Tokens y costo estimado de IA de un consultorio desde una fecha. */
export async function aiUsageForClinic(clinicId: string, since: Date) {
  const db = await getDb();
  const [row] = await db
    .select({
      calls: sql<number>`count(*)::int`,
      tokensIn: sql<number>`coalesce(sum(((${schema.assistantEvents.output})::jsonb->>'in')::int + ((${schema.assistantEvents.output})::jsonb->>'cacheRead')::int + ((${schema.assistantEvents.output})::jsonb->>'cacheWrite')::int), 0)::int`,
      tokensOut: sql<number>`coalesce(sum(((${schema.assistantEvents.output})::jsonb->>'out')::int), 0)::int`,
    })
    .from(schema.assistantEvents)
    .where(
      and(
        eq(schema.assistantEvents.clinicId, clinicId),
        eq(schema.assistantEvents.kind, "modelo"),
        eq(schema.assistantEvents.name, "uso"),
        gte(schema.assistantEvents.createdAt, since),
      ),
    );
  const costUsd = (row.tokensIn * PRICE_IN + row.tokensOut * PRICE_OUT) / 1_000_000;
  return { ...row, costUsd };
}
