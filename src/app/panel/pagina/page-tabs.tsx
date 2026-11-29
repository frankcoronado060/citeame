import Link from "next/link";
import { cx } from "@/components/ui";
import { getMessages } from "@/i18n/server";

export async function PageTabs({ active }: { active: "contenido" | "galeria" }) {
  const { m } = await getMessages();
  const tabs = [
    { id: "contenido", label: m.settings.page.tabContent, href: "/panel/pagina" },
    { id: "galeria", label: m.settings.page.tabGallery, href: "/panel/pagina/galeria" },
  ] as const;
  return (
    <div className="mb-6 flex gap-1 border-b border-line">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          className={cx(
            "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
            active === t.id ? "border-brand-600 text-brand-700" : "border-transparent text-muted hover:text-ink",
          )}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
