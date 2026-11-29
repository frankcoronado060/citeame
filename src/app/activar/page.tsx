import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Card, Logo } from "@/components/ui";
import { accessState } from "@/lib/access";
import { requireAccount } from "@/lib/auth";
import { PLAN_INFO, PLAN_USD, planPriceLabel, SELLABLE_PLANS } from "@/lib/plans";
import { formatShortDate, localDateStr } from "@/lib/time";
import { getMessages } from "@/i18n/server";
import { ActivateForm } from "./activate-form";
import { PayForm } from "./pay-form";
import { PAYABLE_MONTHS } from "@/lib/payments";
import { wompiConfig } from "@/lib/wompi";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.auth.activate.metaTitle };
}

async function ActivateContent() {
  const { clinic, user } = await requireAccount();
  const { m, locale } = await getMessages();
  const t = m.auth.activate;
  const state = accessState(clinic);
  if (state === "activa") redirect("/panel");
  const copy = t.copy[state];
  const planText = (p: (typeof SELLABLE_PLANS)[number]) => m.common.plans[p] ?? PLAN_INFO[p];
  const payOnline = state !== "suspendida" && !!wompiConfig();
  const sales = process.env.CITEAME_SALES_WHATSAPP;
  const salesText = encodeURIComponent(t.salesText(clinic.doctorName, user.email));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <Card className="p-6 sm:p-8">
        <p className="text-sm font-medium text-brand-600">{clinic.doctorName}</p>
        <h1 className="mt-1 font-display text-3xl leading-tight">{copy.title}</h1>
        <p className="mt-3 text-muted">{copy.body}</p>
        {state === "vencida" && clinic.paidUntil && (
          <p className="mt-2 text-sm text-muted">{t.expiredOn(formatShortDate(localDateStr(clinic.paidUntil, clinic.timezone), locale))}</p>
        )}
        {payOnline && (
          <div className="mt-8">
            <PayForm
              plans={SELLABLE_PLANS.map((p) => ({ id: p, name: planText(p).name, priceCop: PLAN_INFO[p].priceCop, priceUsd: PLAN_USD[p] }))}
              months={[...PAYABLE_MONTHS]}
              defaultPlan={SELLABLE_PLANS.includes(clinic.plan) ? clinic.plan : "pro"}
            />
          </div>
        )}
        {payOnline ? (
          <details className="mt-6 border-t border-line pt-5">
            <summary className="cursor-pointer text-sm font-medium text-muted hover:text-ink">{t.haveCode}</summary>
            <div className="mt-4">
              <ActivateForm />
            </div>
          </details>
        ) : (
          <div className="mt-8">
            <ActivateForm />
          </div>
        )}
        <div className="mt-6 border-t border-line pt-5 text-sm text-muted">
          {payOnline ? t.preferTransfer : t.noCodeYet}{" "}
          {sales ? (
            <a href={`https://wa.me/${sales}?text=${salesText}`} target="_blank" rel="noreferrer" className="font-medium text-brand-600 hover:underline">
              {t.whatsappToPay}
            </a>
          ) : (
            <Link href="/precios" className="font-medium text-brand-600 hover:underline">
              {t.seePlans}
            </Link>
          )}
          .
        </div>
      </Card>

      <div className="space-y-4">
        {SELLABLE_PLANS.map((p) => {
          const text = planText(p);
          return (
            <Card key={p} className="p-5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-lg font-semibold">{text.name}</p>
                <p className="font-display text-2xl">
                  {planPriceLabel(p, locale)}
                  <span className="text-sm text-muted"> {m.common.perMonth}</span>
                </p>
              </div>
              <p className="mt-1 text-sm text-muted">{text.description}</p>
              <ul className="mt-3 space-y-1 text-sm">
                {text.features.map((f) => (
                  <li key={f}>✓ {f}</li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default async function ActivarPage() {
  const { m } = await getMessages();
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-6">
        <Logo />
        <div className="flex items-center gap-4">
          <LanguageSwitcher />
          <form action={logout}>
            <button className="text-sm text-muted hover:text-ink">{m.common.logout}</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 pb-16">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface" />}>
          <ActivateContent />
        </Suspense>
      </main>
    </div>
  );
}
