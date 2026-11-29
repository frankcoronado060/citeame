import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/ui";

export default function AdminAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink px-4">
      <div className="w-full max-w-sm">
        <div className="w-full rounded-2xl bg-surface p-7 shadow-2xl">
          <div className="mb-6 flex items-center justify-between">
            <Logo />
            <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white">Admin</span>
          </div>
          {children}
        </div>
        <div className="mt-4 flex justify-center">
          <LanguageSwitcher tone="dark" />
        </div>
      </div>
    </div>
  );
}
