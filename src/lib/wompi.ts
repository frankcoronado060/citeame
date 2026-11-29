import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Wompi (pasarela de Bancolombia). Documentación: https://docs.wompi.co/docs/colombia/
 * Las cuatro llaves salen del panel de Wompi (Desarrolladores). Las de prueba empiezan por
 * pub_test_ / prv_test_ / test_integrity_ / test_events_; las reales por pub_prod_ / prv_prod_ / prod_…
 */

export type WompiConfig = { publicKey: string; privateKey: string; integritySecret: string; eventsSecret: string };

export function wompiConfig(): WompiConfig | null {
  const publicKey = process.env.WOMPI_PUBLIC_KEY ?? "";
  const privateKey = process.env.WOMPI_PRIVATE_KEY ?? "";
  const integritySecret = process.env.WOMPI_INTEGRITY_SECRET ?? "";
  const eventsSecret = process.env.WOMPI_EVENTS_SECRET ?? "";
  if (!publicKey || !privateKey || !integritySecret || !eventsSecret) return null;
  return { publicKey, privateKey, integritySecret, eventsSecret };
}

export function isSandbox(publicKey: string) {
  return publicKey.startsWith("pub_test_");
}

export function apiBase(publicKey: string) {
  return isSandbox(publicKey) ? "https://sandbox.wompi.co/v1" : "https://production.wompi.co/v1";
}

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

/** Firma de integridad: SHA256 de referencia + monto en centavos + moneda (+ fecha de expiración) + secreto. */
export function integritySignature(reference: string, amountInCents: number, currency: string, secret: string, expirationTime?: string) {
  return sha256(`${reference}${amountInCents}${currency}${expirationTime ?? ""}${secret}`);
}

/** URL del Web Checkout de Wompi para un pago. */
export function checkoutUrl(
  cfg: WompiConfig,
  p: { reference: string; amountInCents: number; redirectUrl?: string; email?: string; fullName?: string; expirationTime?: string },
) {
  const params = new URLSearchParams({
    "public-key": cfg.publicKey,
    currency: "COP",
    "amount-in-cents": String(p.amountInCents),
    reference: p.reference,
    "signature:integrity": integritySignature(p.reference, p.amountInCents, "COP", cfg.integritySecret, p.expirationTime),
  });
  if (p.redirectUrl) params.set("redirect-url", p.redirectUrl);
  if (p.expirationTime) params.set("expiration-time", p.expirationTime);
  if (p.email) params.set("customer-data:email", p.email);
  if (p.fullName) params.set("customer-data:full-name", p.fullName);
  return `https://checkout.wompi.co/p/?${params.toString()}`;
}

export type WompiTransaction = {
  id: string;
  reference: string;
  status: "PENDING" | "APPROVED" | "DECLINED" | "VOIDED" | "ERROR";
  amount_in_cents: number;
  currency: string;
  payment_method_type?: string;
};

export type WompiEvent = {
  event: string;
  data: { transaction?: WompiTransaction } & Record<string, unknown>;
  environment?: string;
  signature?: { properties?: string[]; checksum?: string };
  timestamp?: number;
};

function pick(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);
}

/**
 * Verifica un evento: SHA256 de los valores de signature.properties (leídos desde data, en ese orden),
 * más el timestamp, más el secreto de eventos. Se compara con signature.checksum o el encabezado X-Event-Checksum.
 */
export function verifyEventChecksum(event: WompiEvent, secret: string, headerChecksum?: string | null) {
  const props = event.signature?.properties;
  const given = (headerChecksum || event.signature?.checksum || "").toLowerCase();
  if (!Array.isArray(props) || !props.length || typeof event.timestamp !== "number" || !given) return false;
  const values = props.map((p) => pick(event.data, p));
  if (values.some((v) => v === undefined || v === null)) return false;
  const expected = sha256(`${values.map(String).join("")}${event.timestamp}${secret}`);
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Consulta una transacción en Wompi (con la llave privada, solo en el servidor). */
export async function fetchTransaction(cfg: WompiConfig, id: string): Promise<WompiTransaction | null> {
  if (!/^[\w-]{3,80}$/.test(id)) return null;
  const res = await fetch(`${apiBase(cfg.publicKey)}/transactions/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${cfg.privateKey}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { data?: WompiTransaction } & Partial<WompiTransaction>;
  const tx = body.data ?? (body as WompiTransaction);
  return tx && tx.reference ? tx : null;
}
