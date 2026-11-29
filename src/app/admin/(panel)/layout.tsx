import Link from "next/link";
import { Suspense } from "react";
import { adminLogout } from "@/app/actions/admin";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/ui";
import { getMessages } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = { robots: { index: false, follow: false } };

async function AdminBox() {
  const admin = await requireAdmin();
  const { m } = await getMessages();
  return (
    <div className="rounded-xl bg-white/5 p-3 text-sm">
      <p className="truncate font-medium text-white">{admin.name}</p>
      <p className="truncate text-xs text-white/50">{admin.email}</p>
      <div className="mt-2 flex justify-between text-xs">
        <Link href="/admin/seguridad" className="text-white/70 hover:text-white">
          {m.admin.nav.security}
        </Link>
        <form action={adminLogout}>
          <button className="text-white/70 hover:text-white">{m.common.logout}</button>
        </form>
      </div>
    </div>
  );
}

const NAV = [
  { href: "/admin", key: "clinics" },
  { href: "/admin/codigos", key: "codes" },
  { href: "/admin/pagos", key: "payments" },
  { href: "/admin/respaldos", key: "backups" },
  { href: "/admin/seguridad", key: "security" },
] as const;

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const { m } = await getMessages();
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col justify-between bg-ink px-3 py-5">
        <div>
          <div className="mb-7 flex items-center gap-2 px-2">
            <Logo className="[&_span]:text-white" />
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/80">{m.admin.badge}</span>
          </div>
          <nav className="space-y-0.5">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="block rounded-lg px-3 py-2 text-sm text-white/75 hover:bg-white/10 hover:text-white">
                {m.admin.nav[n.key]}
              </Link>
            ))}
          </nav>
        </div>
        <div className="space-y-2">
          <LanguageSwitcher tone="dark" className="px-2" />
          <Suspense fallback={<div className="h-20 rounded-xl bg-white/5" />}>
            <AdminBox />
          </Suspense>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
    </div>
  );
}
