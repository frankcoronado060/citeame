"use client";

import { useActionState, useState } from "react";
import { startCheckout } from "@/app/actions/payments";
import { SubmitButton } from "@/components/form-bits";
import { cx } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { formatMoney, formatUsd } from "@/lib/format";
import { initialFormState } from "@/lib/form";

type PlanOption = { id: string; name: string; priceCop: number; priceUsd: number };

export function PayForm({
  plans,
  months,
  defaultPlan,
  submitLabel,
  note,
}: {
  plans: PlanOption[];
  months: number[];
  defaultPlan: string;
  submitLabel?: string;
  note?: string;
}) {
  const { m: msg, locale } = useMessages();
  const t = msg.auth.pay;
  const [state, action] = useActionState(startCheckout, initialFormState);
  const [plan, setPlan] = useState(defaultPlan);
  const [m, setM] = useState(1);
  const selected = plans.find((p) => p.id === plan);
  const price = selected?.priceCop ?? 0;
  // En inglés y francés se muestra en dólares; Wompi cobra en pesos.
  const show = (cop: number, usd: number) => (locale === "es" ? formatMoney(cop) : formatUsd(usd, locale));

  return (
    <form action={action} className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t.plan}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {plans.map((p) => (
            <label key={p.id} className={cx("flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm", plan === p.id ? "border-brand-600 bg-brand-50" : "border-line-strong")}>
              <input type="radio" name="plan" value={p.id} checked={plan === p.id} onChange={() => setPlan(p.id)} className="mt-1 accent-brand-600" />
              <span>
                <span className="block font-medium">{p.name}</span>
                <span className="text-muted">{t.perMonth(show(p.priceCop, p.priceUsd))}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t.howManyMonths}</legend>
        <div className="flex flex-wrap gap-2">
          {months.map((n) => (
            <label key={n} className={cx("cursor-pointer rounded-lg border px-3 py-1.5 text-sm", m === n ? "border-brand-600 bg-brand-50 font-medium" : "border-line-strong")}>
              <input type="radio" name="months" value={n} checked={m === n} onChange={() => setM(n)} className="sr-only" />
              {msg.common.months(n)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex items-baseline justify-between rounded-xl bg-canvas px-4 py-3">
        <span className="text-sm text-muted">{t.total}</span>
        <span className="font-display text-2xl">{show(price * m, (selected?.priceUsd ?? 0) * m)}</span>
      </div>
      {locale !== "es" && <p className="-mt-2 text-xs text-muted">{t.chargedInCop(formatMoney(price * m))}</p>}
      {state.error && <p className="text-sm text-red-ink">{state.error}</p>}
      <SubmitButton size="lg" className="w-full" pendingText={t.submitting}>
        {submitLabel ?? t.submit}
      </SubmitButton>
      <p className="text-center text-xs text-muted">{note ?? t.note}</p>
    </form>
  );
}
