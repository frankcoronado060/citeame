import Link from "next/link";
import { Suspense } from "react";
import { AccessBadge, Kpi } from "@/components/admin-bits";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Card, EmptyState, Input, cx } from "@/components/ui";
import { accessState } from "@/lib/access";
import { requireAdmin } from "@/lib/admin-auth";
import { listClinicsForAdmin } from "@/lib/admin-queries";
import { formatMoney, normalizePhone } from "@/lib/format";
import { getMessages } from "@/i18n/server";
import { PLAN_INFO } from "@/lib/plans";
import { formatShortDate, localDateStr } from "@/lib/time";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.admin.meta.clinics };
}

const TZ = "America/Bogota";
const FILTERS = ["todos", "activa", "pendiente", "vence", "vencida", "suspendida"] as const;

async function Clinics({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await requireAdmin();
  const { m, locale } = await getMessages();
  const t = m.admin.clinics;
  const sp = await searchParams;
  const filter = typeof sp.f === "string" ? sp.f : "todos";
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const now = new Date();
  const all = await listClinicsForAdmin(now);
  const withState = all.map((c) => ({ ...c, state: accessState(c, now) }));
  const soon = (c: (typeof withState)[number]) =>
    c.state === "activa" && c.paidUntil && c.paidUntil.getTime() - now.getTime() < 7 * 86_400_000;

  const active = withState.filter((c) => c.state === "activa");
  const mrr = active.reduce((s, c) => s + PLAN_INFO[c.plan].priceCop, 0);
  const rows = withState.filter((c) => {
    if (q && ![c.doctorName, c.name, c.ownerEmail, c.city, c.specialty].some((v) => v?.toLowerCase().includes(q))) return false;
    if (filter === "todos") return true;
    if (filter === "vence") return soon(c);
    return c.state === filter;
  });

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label={t.kpiActive} value={active.length} hint={t.kpiActiveHint(active.filter((c) => c.plan === "piloto").length)} />
        <Kpi label={t.kpiMrr} value={formatMoney(mrr)} hint={t.kpiMrrHint} />
        <Kpi label={t.kpiPending} value={withState.filter((c) => c.state === "pendiente").length} hint={t.kpiPendingHint} />
        <Kpi label={t.kpiSoon} value={withState.filter(soon).length} hint={t.kpiSoonHint(withState.filter((c) => c.state === "vencida").length)} />
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex flex-wrap gap-1">
            {FILTERS.map((f) => (
              <Link
                key={f}
                href={`/admin?f=${f}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                className={cx("rounded-full px-3 py-1 text-sm", filter === f ? "bg-ink text-white" : "text-muted hover:bg-ink/5")}
              >
                {t.filters[f]}
              </Link>
            ))}
          </div>
          <form className="w-64">
            <input type="hidden" name="f" value={filter} />
            <Input name="q" defaultValue={q} placeholder={t.searchPlaceholder} className="h-9" />
          </form>
        </div>
        {rows.length === 0 ? (
          <EmptyState title={t.empty} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-canvas/60 text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{t.colDoctor}</th>
                  <th className="px-3 py-2.5 font-medium">{t.colStatus}</th>
                  <th className="px-3 py-2.5 font-medium">{t.colPlan}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t.colPatients}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t.colAppts}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t.colOnline}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t.colChats}</th>
                  <th className="px-4 py-2.5 font-medium">{t.colLastActivity}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((c) => (
                  <tr key={c.id} className="hover:bg-canvas/40">
                    <td className="px-4 py-3">
                      <Link href={`/admin/consultorios/${c.id}`} className="font-medium hover:text-brand-600 hover:underline">
                        {c.doctorName}
                      </Link>
                      <p className="text-xs text-muted">
                        {c.specialty}
                        {c.city && ` · ${c.city}`} · {c.ownerEmail}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <AccessBadge state={c.state} labels={m.admin.access} />
                    </td>
                    <td className="px-3 py-3">
                      <p>{m.common.plans[c.plan].name}</p>
                      <p className={cx("text-xs", soon(c) ? "font-medium text-amber-ink" : "text-muted")}>
                        {c.paidUntil ? formatShortDate(localDateStr(c.paidUntil, TZ), locale) : "—"}
                      </p>
                      {(soon(c) || c.state === "vencida") && c.phone && normalizePhone(c.phone) && (
                        <a
                          href={`https://wa.me/${normalizePhone(c.phone)}?text=${encodeURIComponent(
                            `Hola, ${c.doctorName}. Te escribo de Citéame: tu plan ${c.state === "vencida" ? "se venció" : `vence el ${formatShortDate(localDateStr(c.paidUntil!, TZ))}`}. Puedes renovarlo desde tu panel, en Ajustes → Mi plan. ¿Te ayudo con algo?`,
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block text-xs font-medium text-brand-600 hover:underline"
                        >
                          {t.remindWhatsApp}
                        </a>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{c.patients}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{c.appts30}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{c.online30}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{c.convs30}</td>
                    <td className="px-4 py-3 text-muted">{c.lastActivity ? formatShortDate(localDateStr(c.lastActivity, TZ), locale) : t.noUse}</td>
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

export default async function AdminHome(props: PageProps<"/admin">) {
  const { m } = await getMessages();
  return (
    <>
      <PageHeader title={m.admin.clinics.title} description={m.admin.clinics.description} />
      <Suspense fallback={<SkeletonBlock className="h-96" />}>
        <Clinics searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
