import type { Locale } from "@/i18n/config";
import { messages } from "@/i18n/messages";
/**
 * Mensajes fijos de la recepcionista. Se envían tal cual, sin pasar por el modelo,
 * en los casos de seguridad que define docs/fase2-recepcionista-ia.md.
 */


/** Mensajes fijos de Ceci en el idioma de la conversación (están en src/i18n/messages/ceci). */
export function ceciText(locale: Locale) {
  return messages[locale].ceci;
}

/** ¿El mensaje es una aceptación explícita de la autorización? */
export function isConsentAcceptance(text: string) {
  const t = normalize(text).replace(/[.!¡\s]+$/g, "");
  return (
    /^(si,?\s*)?acepto$/.test(t) || // español
    /^(yes,?\s*)?(i\s+)?accept$/.test(t) || // inglés
    /^(oui,?\s*)?(j'?\s*)?accepte$/.test(t) // francés
  );
}

export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
