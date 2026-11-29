import { NextResponse } from "next/server";
import { applyTransaction } from "@/lib/payments";
import { verifyEventChecksum, wompiConfig, type WompiEvent } from "@/lib/wompi";

/**
 * Avisos de Wompi (configurar esta URL en el panel de Wompi: https://tu-dominio/api/wompi).
 * Se responde 200 a todo aviso válido; si no, Wompi reintenta (30 min, 3 h y 24 h).
 */
export async function POST(req: Request) {
  const cfg = wompiConfig();
  if (!cfg) return NextResponse.json({ ok: false }, { status: 503 });
  let event: WompiEvent;
  try {
    event = (await req.json()) as WompiEvent;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!verifyEventChecksum(event, cfg.eventsSecret, req.headers.get("x-event-checksum"))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  if (event.event !== "transaction.updated" || !event.data?.transaction) return NextResponse.json({ ok: true });

  const result = await applyTransaction(event.data.transaction);
  if (!result.ok) {
    // Monto distinto o referencia desconocida: no se activa nada y queda en el registro del servidor.
    console.error(`[wompi] aviso no aplicado: ${result.reason} ${event.data.transaction.reference} ${event.data.transaction.id}`);
  }
  return NextResponse.json({ ok: true });
}
