"use client";

import { createContext, useContext, useEffect } from "react";
import { DEFAULT_LOCALE, type Locale } from "./config";
import { messages, type Messages } from "./messages";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/** Lo pone el layout raíz con el idioma que resolvió el servidor. */
export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = locale === "es" ? "es-CO" : locale;
  }, [locale]);
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

/** Textos en componentes de cliente. Uso: `const { m, locale } = useMessages(); m.common.save`. */
export function useMessages(): { m: Messages; locale: Locale } {
  const locale = useContext(LocaleContext);
  return { m: messages[locale], locale };
}
