"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/app/actions/locale";
import { LOCALE_LABEL, LOCALES } from "@/i18n/config";
import { useMessages } from "@/i18n/client";
import { cx } from "./ui";

/** Selector de idioma (español, inglés, francés). Se guarda en el navegador. */
export function LanguageSwitcher({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const { m, locale } = useMessages();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className={cx("inline-flex items-center gap-1.5 text-sm", tone === "dark" ? "text-white/70" : "text-muted", className)}>
      <span aria-hidden>🌐</span>
      <span className="sr-only">{m.common.language}</span>
      <select
        value={locale}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          start(async () => {
            await setLocale(next);
            router.refresh();
          });
        }}
        className={cx(
          "cursor-pointer rounded-md border-0 bg-transparent py-1 pr-6 text-sm focus:ring-2 focus:ring-brand-500",
          tone === "dark" ? "text-white [&>option]:text-ink" : "text-inherit",
        )}
        aria-label={m.common.language}
      >
        {LOCALES.map((l) => (
          <option key={l} value={l}>
            {LOCALE_LABEL[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
