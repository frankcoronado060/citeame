import "server-only";
import { cookies, headers } from "next/headers";
import { DEFAULT_LOCALE, isLocale, matchAcceptLanguage, type Locale } from "./config";
import { messages, type Messages } from "./messages";

/**
 * Idioma de esta visita: el que la persona eligió (cookie) o, si no ha elegido, el de su navegador.
 * Lee cookies y encabezados, así que solo se usa dentro de un <Suspense> o en acciones de servidor.
 */
export async function getLocale(): Promise<Locale> {
  const chosen = (await cookies()).get("citeame_lang")?.value;
  if (isLocale(chosen)) return chosen;
  return matchAcceptLanguage((await headers()).get("accept-language")) ?? DEFAULT_LOCALE;
}

/** Textos en el idioma de esta visita. Uso: `const { m, locale } = await getMessages(); m.landing.heroTitle`. */
export async function getMessages(): Promise<{ m: Messages; locale: Locale }> {
  const locale = await getLocale();
  return { m: messages[locale], locale };
}
