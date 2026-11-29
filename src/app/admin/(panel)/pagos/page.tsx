import Link from "next/link";
import { Suspense } from "react";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, Card, EmptyState } from "@/components/ui";
import { requireAdmin } from "@/lib/admin-auth";
import { listPayments } from "@/lib/admin-queries";
import { formatMoney } from "@/lib/format";
import { getMessages } from "@/i18n/server";
import { formatShortDate, formatTime12, localDateStr, localTimeStr } from "@/lib/time";
import { isSandbox, wompiConfig } from "@/lib/wompi";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.admin.meta.payments };
}

const TZ = "America/Bogota";

const TONE = { aprobado: "brand", pendiente: "amber", rechazado: "red", anulado: "neutral", error: "red" } as const;

async function Payments() {
  await requireAdmin();
  const { m, locale } = await getMessages();
  const t = m.admin.payments;
  const rows = await listPayments();
  const now = new Date();
  const monthKey = localDateStr(now, TZ).slice(0, 7);
  const approvedThisMonth = rows.filter((r) => r.status === "aprobado" && localDateStr(r.createdAt, TZ).startsWith(monthKey));
  const total = approvedThisMonth.reduce((s, r) => s + r.amountCop, 0);

  return (
    <>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <p className="text-sm text-muted">{t.monthTotal}</p>
          <p className="mt-1 font-display text-3xl">{formatMoney(total)}</p>
          <p className="text-sm text-muted">{t.approvedCount(approvedThisMonth.length)}</p>
        </Card>
        <Card className="p-5 text-sm">
          <p className="font-medium">{t.howTitle}</p>
          <p className="mt-1 text-muted">{t.howBody}</p>
        </Card>
      </div>
      <Card className="mt-6 overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState title={t.empty} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-canvas/60 text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{t.colDate}</th>
                  <th className="px-3 py-2.5 font-medium">{t.colClinic}</th>
                  <th className="px-3 py-2.5 font-medium">{t.colPlan}</th>
                  <th className="px-3 py-2.5 font-medium">{t.colAmount}</th>
                  <th className="px-3 py-2.5 font-medium">{t.colStatus}</th>
                  <th className="px-4 py-2.5 font-medium">{t.colReference}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      {formatShortDate(localDateStr(r.createdAt, TZ), locale)} <span className="text-muted">{formatTime12(localTimeStr(r.createdAt, TZ), locale)}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <Link href={`/admin/consultorios/${r.clinicId}`} className="font-medium hover:text-brand-600">{r.doctorName}</Link>
                      <span className="block text-xs text-muted">{r.clinicName}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">{m.common.plans[r.plan].name} · {m.common.months(r.months)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">{formatMoney(r.amountCop)}{r.paymentMethod && <span className="block text-xs text-muted">{r.paymentMethod}</span>}</td>
                    <td className="px-3 py-2.5"><Badge tone={TONE[r.status]}>{t.status[r.status]}</Badge></td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted">{r.reference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

function ModeNote({ t }: { t: { notConnected: string; sandbox: string } }) {
  const cfg = wompiConfig();
  if (!cfg) return <p className="mt-2 rounded-lg bg-amber-soft px-3 py-2 text-sm text-amber-ink">{t.notConnected}</p>;
  if (isSandbox(cfg.publicKey)) return <p className="mt-2 rounded-lg bg-blue-soft px-3 py-2 text-sm text-blue-ink">{t.sandbox}</p>;
  return null;
}

export default async function PagosPage() {
  const { m } = await getMessages();
  return (
    <>
      <PageHeader title={m.admin.payments.title} description={m.admin.payments.description} />
      <ModeNote t={m.admin.payments} />
      <Suspense fallback={<SkeletonBlock className="mt-6 h-96" />}>
        <Payments />
      </Suspense>
    </>
  );
}
