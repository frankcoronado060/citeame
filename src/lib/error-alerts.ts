import "server-only";
import { emailConfigured, sendEmail } from "@/lib/email";

/**
 * Alerta de errores del servidor por correo (a ALERT_EMAIL, con Resend).
 * Máximo un correo cada 15 minutos por servidor; los demás se cuentan y se avisan en el siguiente.
 * Nunca lleva datos de pacientes: se tapan los números largos (celulares, cédulas) y los correos.
 */
const WINDOW_MS = 15 * 60_000;
let lastSent = 0;
let suppressed = 0;

export function scrubError(text: string) {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[correo]")
    .replace(/\d{6,}/g, "[número]")
    .slice(0, 400);
}

export async function reportServerError(err: unknown, where: { path: string; method: string; routeType?: string }, now = Date.now()) {
  const e = err as { name?: string; message?: string; digest?: string };
  const summary = `${e?.name ?? "Error"}: ${scrubError(String(e?.message ?? err))}`;
  console.error("[alerta]", where.method, where.path, summary, e?.digest ?? "");

  const to = process.env.ALERT_EMAIL?.trim();
  if (!to || !emailConfigured()) return false;
  if (now - lastSent < WINDOW_MS) {
    suppressed++;
    return false;
  }
  const extra = suppressed ? `\n\nAdemás hubo ${suppressed} error(es) más en los últimos 15 minutos (míralos en los logs de Vercel).` : "";
  lastSent = now;
  suppressed = 0;
  const text = `Citéame tuvo un error en el servidor.\n\nDónde: ${where.method} ${where.path} (${where.routeType ?? "ruta"})\nQué: ${summary}${e?.digest ? `\nCódigo: ${e.digest}` : ""}${extra}`;
  return sendEmail({ to, subject: `Citéame: error en ${where.path}`, text, html: `<pre style="font-family:monospace;white-space:pre-wrap">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>` });
}

/** Solo para pruebas. */
export function resetErrorAlerts() {
  lastSent = 0;
  suppressed = 0;
}
