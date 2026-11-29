import "server-only";

/**
 * Correo automático con Resend (https://resend.com). Llaves en .env.local:
 *   RESEND_API_KEY=re_...            (Resend → API Keys)
 *   EMAIL_FROM="Citéame <hola@citeame.co>"   (un remitente de un dominio verificado en Resend)
 * Sin llave: en el computador el correo se muestra en la consola del servidor (para probar);
 * publicado, no se envía nada y la app ofrece escribirle al soporte.
 */
export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/** En desarrollo sin Resend, los correos se escriben en la consola para poder probar el flujo. */
export function emailDevFallback() {
  return !emailConfigured() && process.env.NODE_ENV !== "production";
}

export type Email = { to: string; subject: string; html: string; text: string };

export async function sendEmail(mail: Email): Promise<boolean> {
  if (!emailConfigured()) {
    if (emailDevFallback()) {
      console.log(`\n[correo de prueba, sin Resend] Para: ${mail.to}\nAsunto: ${mail.subject}\n${mail.text}\n`);
      return true;
    }
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text }),
    });
    if (!res.ok) console.error("[correo] Resend respondió", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (err) {
    console.error("[correo] no se pudo enviar", err);
    return false;
  }
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Plantilla simple con los colores de Citéame: saludo, párrafos, botón y pie. */
export function layoutEmail(p: { hello: string; paragraphs: string[]; button?: { label: string; url: string }; after?: string; footer: string }): { html: string; text: string } {
  const html = `<!doctype html><html><body style="margin:0;background:#f6f4ef;font-family:Arial,Helvetica,sans-serif;color:#13201c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:16px;padding:32px" cellpadding="0" cellspacing="0"><tr><td>
<p style="margin:0 0 24px;font-weight:bold;font-size:18px;color:#0e6b5c">Citéame</p>
<p style="margin:0 0 16px;font-size:16px">${escape(p.hello)}</p>
${p.paragraphs.map((t) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.5">${escape(t)}</p>`).join("")}
${p.button ? `<p style="margin:24px 0"><a href="${escape(p.button.url)}" style="background:#0e6b5c;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold;display:inline-block">${escape(p.button.label)}</a></p>` : ""}
${p.after ? `<p style="margin:0 0 16px;font-size:13px;color:#5b6b66">${escape(p.after)}</p>` : ""}
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;color:#5b6b66">${escape(p.footer)}</p>
</td></tr></table></body></html>`;
  const text = [p.hello, "", ...p.paragraphs, ...(p.button ? ["", `${p.button.label}: ${p.button.url}`] : []), ...(p.after ? ["", p.after] : []), "", p.footer].join("\n");
  return { html, text };
}
