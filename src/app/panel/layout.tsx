import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/ui";
import { getMessages } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { daysLeft, shouldShowRenewal } from "@/lib/renewal";
import { formatShortDate, localDateStr } from "@/lib/time";
import { NavLinks } from "./nav-links";

async function AccountBox() {
  const { user, clinic } = await requireUser();
  const { m } = await getMessages();
  return (
    <div className="rounded-xl border border-line bg-canvas/60 p-3">
      <p className="truncate text-sm font-semibold">{clinic.doctorName}</p>
      <p className="truncate text-xs text-muted">{user.email}</p>
      <div className="mt-3 flex items-center justify-between">
        <Link href={`/${clinic.slug}`} target="_blank" className="text-xs font-medium text-brand-600 hover:underline">
          {m.panel.layout.viewMyPage}
        </Link>
        <form action={logout}>
          <button className="text-xs text-muted hover:text-ink">{m.common.logout}</button>
        </form>
      </div>
      <LanguageSwitcher className="mt-2" />
    </div>
  );
}

/** Aviso de renovación: desde 7 días antes del vencimiento, solo para el doctor dueño. */
async function RenewalNotice() {
  const { user, clinic } = await requireUser();
  if (user.role !== "owner" || !clinic.paidUntil || !shouldShowRenewal(clinic.paidUntil)) return null;
  const { m, locale } = await getMessages();
  const left = daysLeft(clinic.paidUntil) ?? 0;
  const date = formatShortDate(localDateStr(clinic.paidUntil, clinic.timezone), locale);
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-ink/20 bg-amber-soft px-4 py-3 text-sm text-amber-ink">
      <p>
        {m.panel.layout.renewalBefore}
        <strong>{date}</strong>
        {m.panel.layout.renewalAfter(left)}
      </p>
      <Link href="/panel/ajustes#plan" className="rounded-lg bg-amber-ink px-3 py-1.5 font-medium text-white hover:opacity-90">
        {m.panel.layout.renew}
      </Link>
    </div>
  );
}

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between border-r border-line bg-surface px-3 py-5 md:flex">
        <div>
          <Link href="/panel" className="mb-7 block px-3">
            <Logo />
          </Link>
          <NavLinks />
        </div>
        <Suspense fallback={<div className="h-[92px] animate-pulse rounded-xl bg-canvas" />}>
          <AccountBox />
        </Suspense>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 md:hidden">
          <Logo />
          <LanguageSwitcher />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10 md:pt-8">
          <Suspense fallback={null}>
            <RenewalNotice />
          </Suspense>
          {children}
        </main>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 backdrop-blur md:hidden">
        <NavLinks orientation="horizontal" />
      </div>
    </div>
  );
}
