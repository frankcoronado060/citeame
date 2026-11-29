/** Precio de una consulta: si es 0, el doctor no lo publicó ("Consultar"). */
export function formatCop(value: number, onRequest = "Consultar") {
  if (!value) return onRequest;
  return formatMoney(value);
}

/** Cantidad de plata (totales, ingresos): 0 se muestra como $ 0. */
export function formatMoney(value: number) {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value);
}

/** Dólares: "US$30" en inglés, "30 $ US" en francés. */
export function formatUsd(value: number, locale: "es" | "en" | "fr" = "en") {
  return locale === "fr" ? `${value} $ US` : `US$${value}`;
}

/** Quita tildes y caracteres raros para construir el link del doctor. */
export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** Deja solo dígitos y antepone 57 a celulares colombianos de 10 dígitos. */
export function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("3")) return `57${digits}`;
  return digits;
}

export function prettyPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("57")) return `+57 ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
  return phone;
}

export const RESERVED_SLUGS = new Set([
  "recuperar",
  "panel",
  "ingresar",
  "registro",
  "salir",
  "api",
  "precios",
  "ayuda",
  "terminos",
  "privacidad",
  "admin",
  "citeame",
  "cita",
  "activar",
  "cambiar-clave",
  "buscar",
  "media",
  "profesionales",
  "citas",
  "planes",
  "_next",
]);

export const STATUS_LABEL: Record<string, string> = {
  pendiente: "Por confirmar",
  confirmada: "Confirmada",
  completada: "Atendida",
  no_asistio: "No asistió",
  cancelada: "Cancelada",
};

export const REFERRAL_LABEL: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  google: "Google",
  referido: "Me lo recomendaron",
  whatsapp: "WhatsApp",
  otro: "Otro",
};

export const SOURCE_LABEL: Record<string, string> = {
  panel: "Panel",
  pagina: "Página web",
  whatsapp: "WhatsApp",
};
