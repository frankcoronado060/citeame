import Link from "next/link";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./ui";
import { getMessages } from "@/i18n/server";

export async function LegalShell({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  const { m } = await getMessages();
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-6">
        <Link href="/">
          <Logo />
        </Link>
        <nav className="flex items-center gap-4 text-sm text-muted">
          <Link href="/privacidad" className="hover:text-ink">
            {m.common.privacy}
          </Link>
          <Link href="/terminos" className="hover:text-ink">
            {m.common.terms}
          </Link>
          <LanguageSwitcher />
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-20">
        <h1 className="font-display text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-muted">{m.legal.shell.effectiveSince(updated)}</p>
        {m.legal.shell.prevailNote && (
          <p className="mt-4 rounded-lg border border-line bg-surface px-4 py-3 text-sm text-muted">{m.legal.shell.prevailNote}</p>
        )}
        <div className="mt-8 space-y-4 leading-relaxed text-ink/85 [&_h2]:pt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
          {children}
        </div>
      </main>
    </div>
  );
}
