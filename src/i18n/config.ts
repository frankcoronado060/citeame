/** Idiomas de Citéame. El español es el principal: si falta algo, se usa el español. */
export const LOCALES = ["es", "en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "es";
export const LOCALE_COOKIE = "citeame_lang";

export const LOCALE_LABEL: Record<Locale, string> = { es: "Español", en: "English", fr: "Français" };

/** Locale de Intl para fechas, horas y números. */
export const INTL_LOCALE: Record<Locale, string> = { es: "es-CO", en: "en-US", fr: "fr-FR" };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

/** Elige el idioma a partir del encabezado Accept-Language del navegador ("fr-CA,fr;q=0.9,en;q=0.8"). */
export function matchAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;
  const prefs = header
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  for (const p of prefs) if (isLocale(p.lang)) return p.lang;
  return null;
}
