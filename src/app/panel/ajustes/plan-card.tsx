import { desc, eq } from "drizzle-orm";
import { PayForm } from "@/app/activar/pay-form";
import { Badge, Card, CardHeader } from "@/components/ui";
import { getDb, schema } from "@/db";
import type { Clinic } from "@/db/schema";
import { getMessages } from "@/i18n/server";
import { formatMoney } from "@/lib/format";
import { PAYABLE_MONTHS } from "@/lib/payments";
import { PLAN_INFO, PLAN_USD, SELLABLE_PLANS } from "@/lib/plans";
import { daysLeft, RENEWAL_NOTICE_DAYS } from "@/lib/renewal";
import { formatShortDate, localDateStr } from "@/lib/time";
import { wompiConfig } from "@/lib/wompi";

/** Plan actual, vencimiento, renovación por adelantado e historial de pagos. Solo lo ve el doctor dueño. */
export async function PlanCard({ clinic, now }: { clinic: Clinic; now: Date }) {
  const db = await getDb();
  const { m, locale } = await getMessages();
  const t = m.settings.settings.plan;
  const planName = (id: string) => m.common.plans[id]?.name ?? PLAN_INFO[id as Clinic["plan"]].name;
  const payments = await db
    .select()
    .from(schema.payments)
    .where(eq(schema.payments.clinicId, clinic.id))
    .orderBy(desc(schema.payments.createdAt))
    .limit(12);
  const approved = payments.filter((p) => p.status === "aprobado");
  const left = daysLeft(clinic.paidUntil, now);
  const tz = clinic.timezone;
  const sales = process.env.CITEAME_SALES_WHATSAPP;
  const online = !!wompiConfig();
  const leftText = left === null ? "" : left === 0 ? t.expiresToday : left === 1 ? t.oneDayLeft : t.daysLeft(left);

  return (
    <Card id="plan" className="scroll-mt-6">
      <CardHeader title={t.title} description={t.description} />
      <div className="grid gap-6 px-5 py-4 md:grid-cols-[1fr_1.2fr]">
        <div className="space-y-3 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold">{t.planName(planName(clinic.plan))}</span>
            {left !== null && left <= RENEWAL_NOTICE_DAYS ? <Badge tone="amber">{t.expiresSoon}</Badge> : <Badge tone="brand">{t.active}</Badge>}
          </div>
          {clinic.paidUntil && (
            <p className="text-muted">
              {t.activeUntilBefore}
              <span className="font-medium text-ink">{formatShortDate(localDateStr(clinic.paidUntil, tz), locale)}</span> ({leftText}).
            </p>
          )}
          {clinic.plan === "pro" && <p className="text-muted">{t.upsell(planName("consultorio"))}</p>}
          {approved.length > 0 && (
            <div>
              <p className="mt-4 font-medium">{t.onlinePayments}</p>
              <ul className="mt-1 divide-y divide-line">
                {approved.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3 py-1.5">
                    <span>
                      {formatShortDate(localDateStr(p.createdAt, tz), locale)} · {planName(p.plan)}, {m.common.months(p.months)}
                    </span>
                    <span className="text-muted">{formatMoney(p.amountCop)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div>
          {online ? (
            <PayForm
              plans={SELLABLE_PLANS.map((p) => ({ id: p, name: planName(p), priceCop: PLAN_INFO[p].priceCop, priceUsd: PLAN_USD[p] }))}
              months={[...PAYABLE_MONTHS]}
              defaultPlan={SELLABLE_PLANS.includes(clinic.plan) ? clinic.plan : "pro"}
              submitLabel={t.submitLabel}
              note={t.note}
            />
          ) : (
            <p className="rounded-xl bg-canvas p-4 text-sm text-muted">
              {t.renewBefore}{" "}
              {sales ? (
                <a
                  href={`https://wa.me/${sales}?text=${encodeURIComponent(t.whatsappText(clinic.doctorName))}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-brand-600 hover:underline"
                >
                  {t.writeUsWhatsapp}
                </a>
              ) : (
                t.writeUs
              )}
              .
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
