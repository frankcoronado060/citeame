import type { Metadata } from "next";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ButtonLink, Card, Logo } from "@/components/ui";
import { planPriceLabel, SELLABLE_PLANS } from "@/lib/plans";
import { getMessages } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getMessages();
  return { title: m.landing.pricing.metaTitle, description: m.landing.pricing.metaDescription };
}

export default async function PreciosPage() {
  const { m, locale } = await getMessages();
  const t = m.landing.pricing;
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/">
          <Logo />
        </Link>
        <nav className="flex items-center gap-2">
          <Link href="/ingresar" className="rounded-lg px-3 py-2 text-sm font-medium text-muted hover:text-ink">
            {m.common.login}
          </Link>
          <ButtonLink href="/registro" size="sm">
            {m.common.signup}
          </ButtonLink>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-24 pt-8">
        <div className="text-center">
          <h1 className="font-display text-5xl leading-tight">{t.title}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">{t.subtitle}</p>
        </div>

        <div className="mx-auto mt-12 grid max-w-3xl gap-6 md:grid-cols-2">
          {SELLABLE_PLANS.map((p, i) => {
            const plan = m.common.plans[p];
            return (
              <Card key={p} className={i === 0 ? "border-brand-500 p-7 ring-2 ring-brand-100" : "p-7"}>
                {i === 0 && <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-600">{t.mostChosen}</p>}
                <h2 className="text-2xl font-semibold">{plan.name}</h2>
                <p className="mt-1 text-sm text-muted">{plan.description}</p>
                <p className="mt-6 font-display text-4xl">
                  {planPriceLabel(p, locale)}
                  <span className="text-base text-muted">{t.perMonth}</span>
                </p>
                <ul className="mt-6 space-y-2 text-sm">
                  {plan.features.map((f) => (
                    <li key={f}>✓ {f}</li>
                  ))}
                </ul>
                <ButtonLink href="/registro" variant={i === 0 ? "coral" : "secondary"} className="mt-8 w-full">
                  {t.start}
                </ButtonLink>
              </Card>
            );
          })}
        </div>

        <p className="mt-6 text-center text-sm text-muted">{t.footnote}</p>

        <section className="mx-auto mt-20 max-w-3xl">
          <h2 className="font-display text-3xl">{t.faqTitle}</h2>
          <div className="mt-6 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
            {t.faq.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {f.q}
                  <span className="text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <div className="mt-16 flex justify-center">
          <LanguageSwitcher />
        </div>
      </main>
    </div>
  );
}
