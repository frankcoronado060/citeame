import Link from "next/link";
import type { ReactNode } from "react";
import { getMessages } from "@/i18n/server";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./ui";

export async function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  const { m } = await getMessages();
  const t = m.auth.shell;
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link href="/" className="text-white">
          <Logo className="[&_span]:text-white" />
        </Link>
        <div className="relative z-10 max-w-md">
          <p className="font-display text-4xl leading-tight">{t.quote}</p>
          <p className="mt-6 text-sm text-white/60">{t.quoteNote}</p>
        </div>
        <ul className="relative z-10 space-y-3 text-sm text-white/80">
          {t.bullets.map((b) => (
            <li key={b}>✓ {b}</li>
          ))}
        </ul>
        <div aria-hidden className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-600/40 blur-3xl" />
        <div aria-hidden className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-coral-500/20 blur-3xl" />
      </aside>
      <main className="relative flex items-center justify-center px-5 py-12">
        <LanguageSwitcher className="absolute right-5 top-5" />
        <div className="w-full max-w-md">
          <Link href="/" className="mb-10 inline-block lg:hidden">
            <Logo />
          </Link>
          <h1 className="font-display text-3xl">{title}</h1>
          <p className="mt-2 text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-8 text-sm text-muted">{footer}</div>
        </div>
      </main>
    </div>
  );
}
