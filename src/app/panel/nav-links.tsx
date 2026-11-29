"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";
import { useMessages } from "@/i18n/client";

const LINKS: { href: string; key: "today" | "agenda" | "conversations" | "patients" | "myPage" | "settings"; icon: string }[] = [
  { href: "/panel", key: "today", icon: "M3 12h4l3-8 4 16 3-8h4" },
  { href: "/panel/agenda", key: "agenda", icon: "M4 6h16v14H4zM4 10h16M9 3v4M15 3v4" },
  { href: "/panel/conversaciones", key: "conversations", icon: "M21 12a8 8 0 0 1-11.7 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" },
  { href: "/panel/pacientes", key: "patients", icon: "M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1a3 3 0 0 0-2-2.8M17 5.2a3 3 0 0 1 0 5.6" },
  { href: "/panel/pagina", key: "myPage", icon: "M4 5h16v14H4zM4 9h16M8 13h5M8 16h8" },
  { href: "/panel/ajustes", key: "settings", icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" },
];

export function NavLinks({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const pathname = usePathname();
  const { m } = useMessages();
  return (
    <nav className={cx(orientation === "vertical" ? "space-y-0.5" : "flex justify-around")}>
      {LINKS.map((l) => {
        const active = l.href === "/panel" ? pathname === "/panel" : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={cx(
              orientation === "vertical"
                ? "flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium transition-colors"
                : "flex flex-col items-center gap-1 px-1 py-2 text-[10px] font-medium",
              active ? "bg-brand-50 text-brand-700" : "text-muted hover:bg-ink/5 hover:text-ink",
              orientation === "horizontal" && "bg-transparent hover:bg-transparent",
              orientation === "horizontal" && active && "text-brand-600",
            )}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={l.icon} />
            </svg>
            {m.panel.nav[l.key]}
          </Link>
        );
      })}
    </nav>
  );
}
