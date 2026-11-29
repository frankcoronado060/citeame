import type { Metadata } from "next";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ButtonLink, Logo } from "@/components/ui";
import { getMessages } from "@/i18n/server";

const ROW_TONES = ["bg-brand-50 text-brand-700", "bg-brand-50 text-brand-700", "bg-amber-soft text-amber-ink", "bg-blue-soft text-blue-ink"];

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getMessages();
  return { title: { absolute: m.common.metaTitle }, description: m.common.metaDescription };
}

export default async function Home() {
  const { m } = await getMessages();
  const t = m.landing.home;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link href="/precios" className="rounded-lg px-3 py-2 text-sm font-medium text-muted hover:text-ink">
            {m.common.pricing}
          </Link>
          <Link href="/ingresar" className="rounded-lg px-3 py-2 text-sm font-medium text-muted hover:text-ink">
            {m.common.login}
          </Link>
          <ButtonLink href="/registro" size="sm">
            {m.common.signup}
          </ButtonLink>
        </nav>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3 py-1 text-xs font-medium text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-coral-500" /> {t.badge}
            </p>
            <h1 className="mt-5 font-display text-[44px] leading-[1.05] tracking-tight sm:text-6xl">
              {t.heroBefore}
              <span className="italic text-brand-600">{t.heroHighlight}</span>
              {t.heroAfter}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{t.heroBody}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href="/registro" variant="coral" size="lg">
                {t.ctaPrimary}
              </ButtonLink>
              <Link href="/precios" className="text-sm text-muted hover:text-ink">
                {t.ctaPricing}
              </Link>
            </div>
          </div>

          {/* Vista previa del producto */}
          <div className="relative">
            <div aria-hidden className="absolute -inset-6 -z-10 rounded-[32px] bg-gradient-to-br from-brand-100 via-canvas to-coral-500/10" />
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-[0_24px_60px_-28px_rgb(19_32_28/0.35)]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted">{t.previewToday}</p>
                  <p className="font-display text-xl">{t.previewGreeting}</p>
                </div>
                <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">{t.previewCount}</span>
              </div>
              <ul className="mt-4 divide-y divide-line text-sm">
                {t.previewRows.map(([time, name, kind, status], i) => (
                  <li key={time} className="flex items-center gap-4 py-3">
                    <span className="w-20 font-mono text-xs text-muted">{time}</span>
                    <span className="flex-1">
                      <span className="block font-medium">{name}</span>
                      <span className="text-xs text-muted">{kind}</span>
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${ROW_TONES[i]}`}>{status}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 rounded-xl bg-canvas px-4 py-3 text-sm">
                <p className="text-xs font-medium text-muted">{t.previewChatLabel}</p>
                <p className="mt-1">{t.previewChat}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="max-w-2xl font-display text-4xl leading-tight">{t.problemTitle}</h2>
            <p className="mt-4 max-w-2xl text-muted">{t.problemBody}</p>
            <div className="mt-12 grid gap-6 sm:grid-cols-2">
              {t.features.map((f) => (
                <div key={f.title} className="rounded-2xl border border-line p-6">
                  <h3 className="text-lg font-semibold">{f.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-display text-4xl">{t.stepsTitle}</h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-3">
            {t.steps.map((s, i) => (
              <li key={s.title}>
                <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-600 font-display text-lg text-white">{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24">
          <div className="relative overflow-hidden rounded-3xl bg-brand-900 px-8 py-14 text-white sm:px-14">
            <div aria-hidden className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-600/50 blur-3xl" />
            <h2 className="relative max-w-xl font-display text-4xl leading-tight">{t.finalTitle}</h2>
            <div className="relative mt-8">
              <ButtonLink href="/registro" variant="coral" size="lg">
                {t.finalCta}
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-sm text-muted">
          <Logo className="scale-90" />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>{m.common.madeIn}</span>
            <Link href="/privacidad" className="hover:text-ink">{m.common.privacy}</Link>
            <Link href="/terminos" className="hover:text-ink">{m.common.terms}</Link>
            <Link href="/precios" className="hover:text-ink">{m.common.pricing}</Link>
            <a href="https://www.instagram.com/citeameapp/" target="_blank" rel="noopener noreferrer" className="hover:text-ink">Instagram</a>
            <a href="https://www.tiktok.com/@citeame.app" target="_blank" rel="noopener noreferrer" className="hover:text-ink">TikTok</a>
            <LanguageSwitcher />
          </div>
        </div>
      </footer>
    </div>
  );
}
