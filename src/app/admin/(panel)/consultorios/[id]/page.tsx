import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { saveAdminNotes, suspendClinic, unsuspendClinic } from "@/app/actions/admin";
import { AccessBadge, Kpi } from "@/components/admin-bits";
import { ActionButton, SubmitButton } from "@/components/form-bits";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, Card, CardHeader, Textarea } from "@/components/ui";
import { accessState } from "@/lib/access";
import { requireAdmin } from "@/lib/admin-auth";
import { clinicForAdmin } from "@/lib/admin-queries";
import { aiUsageForClinic } from "@/lib/assistant/usage";
import { getMessages } from "@/i18n/server";
import { formatCop, prettyPhone } from "@/lib/format";
import { formatHourShort, formatShortDate, localDateStr } from "@/lib/time";
import { ActivateClinicForm, ResetPasswordForm } from "../../admin-forms";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.admin.meta.clinic };
}

function Bars({ rows, empty }: { rows: { label: string; n: number }[]; empty: string }) {
  const total = rows.reduce((s, r) => s + r.n, 0);
  if (!total) return <p className="px-5 py-4 text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-2.5 px-5 py-4">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between text-sm">
            <span>{r.label}</span>
            <span className="tabular-nums text-muted">{r.n}</span>
          </div>
          <div className="h-1.5 rounded-full bg-canvas">
            <div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${(r.n / total) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

async function Detail({ params }: { params: PageProps<"/admin/consultorios/[id]">["params"] }) {
  await requireAdmin();
  const { m, locale } = await getMessages();
  const t = m.admin.clinic;
  const { id } = await params;
  const now = new Date();
  const data = await clinicForAdmin(id, now);
  if (!data) notFound();
  const { clinic } = data;
  const aiUsage = await aiUsageForClinic(clinic.id, new Date(now.getTime() - 30 * 86_400_000));
  const tz = clinic.timezone;
  const state = accessState(clinic, now);
  const past = data.byStatus.reduce((s, r) => s + r.n, 0);
  const noShow = data.byStatus.find((r) => r.status === "no_asistio")?.n ?? 0;
  const attended = data.byStatus.find((r) => r.status === "completada")?.n ?? 0;
  const convTotal = data.convStatus.reduce((s, r) => s + r.n, 0);
  const aiResolved = data.convStatus.find((r) => r.status === "ia")?.n ?? 0;
  const pageScore = [clinic.bio, clinic.photoUrl, clinic.address, clinic.whatsapp, clinic.instagram].filter(Boolean).length;

  return (
    <>
      <PageHeader
        title={clinic.doctorName}
        description={
          <>
            {clinic.specialty}
            {clinic.city && ` · ${clinic.city}`} ·{" "}
            <Link href={`/${clinic.slug}`} target="_blank" className="text-brand-600 hover:underline">
              /{clinic.slug} ↗
            </Link>
          </>
        }
        action={<AccessBadge state={state} labels={m.admin.access} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi label={t.kpiPatients} value={data.totals.patients} hint={t.kpiPatientsHint(data.totals.consented)} />
        <Kpi label={t.kpiUpcoming} value={data.totals.upcoming} />
        <Kpi label={t.kpiNoShow} value={attended + noShow ? `${Math.round((noShow / (attended + noShow)) * 100)}%` : "—"} hint={t.kpiNoShowHint(past)} />
        <Kpi label={t.kpiAi} value={convTotal ? `${Math.round((aiResolved / convTotal) * 100)}%` : "—"} hint={t.kpiAiHint(convTotal)} />
        <Kpi label={t.kpiAiCost} value={`US$${aiUsage.costUsd.toFixed(2)}`} hint={t.kpiAiCostHint(aiUsage.calls, Math.round((aiUsage.tokensIn + aiUsage.tokensOut) / 1000))} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader title={t.sourceTitle} description={t.sourceDesc} />
              <Bars empty={t.noData} rows={data.bySource.map((r) => ({ label: m.common.source[r.source], n: r.n }))} />
            </Card>
            <Card>
              <CardHeader title={t.referralTitle} description={t.referralDesc} />
              <Bars empty={t.noData} rows={data.byReferral.map((r) => ({ label: m.common.referral[r.referral], n: r.n }))} />
            </Card>
            <Card>
              <CardHeader title={t.statusTitle} description={t.statusDesc} />
              <Bars empty={t.noData} rows={data.byStatus.map((r) => ({ label: m.common.status[r.status], n: r.n }))} />
            </Card>
            <Card>
              <CardHeader title={t.convTitle} description={t.convDesc} />
              <Bars empty={t.noData} rows={data.convStatus.map((r) => ({ label: t.conv[r.status], n: r.n }))} />
            </Card>
          </div>

          <Card>
            <CardHeader title={t.setupTitle} />
            <div className="grid gap-6 px-5 py-4 text-sm md:grid-cols-2">
              <div>
                <p className="font-medium">{t.services}</p>
                <ul className="mt-1.5 space-y-1 text-muted">
                  {data.services.map((s) => (
                    <li key={s.id}>
                      {s.name} · {s.durationMin} min · {formatCop(s.priceCop, m.common.priceOnRequest)} {!s.active && <Badge>{t.hidden}</Badge>}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 font-medium">{t.publicPage}</p>
                <p className="mt-1 text-muted">
                  {t.pageScore(pageScore)} · {clinic.pagePublished ? t.published : t.unpublished}
                </p>
                <p className="mt-4 font-medium">{t.assistant}</p>
                <p className="mt-1 text-muted">
                  {clinic.assistantName} · {clinic.assistantEnabled ? t.assistantOn : t.assistantOff} · WhatsApp {clinic.whatsappPhoneNumberId ? t.whatsappConnected : t.whatsappDisconnected} ·{" "}
                  {t.faqs(data.faqsCount)}
                </p>
              </div>
              <div>
                <p className="font-medium">{t.hours}</p>
                <ul className="mt-1.5 space-y-0.5 text-muted">
                  {[1, 2, 3, 4, 5, 6, 0].map((wd) => {
                    const b = data.hours.filter((h) => h.weekday === wd);
                    return (
                      <li key={wd}>
                        {m.common.weekdays[wd]}: {b.length ? b.map((h) => `${formatHourShort(h.start, locale)}–${formatHourShort(h.end, locale)}`).join(", ") : t.closed}
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-4 font-medium">{t.team}</p>
                <ul className="mt-1.5 space-y-0.5 text-muted">
                  {data.team.map((u) => (
                    <li key={u.email}>
                      {u.name} · {u.email} · {u.role === "owner" ? t.roleOwner : t.roleSecretary}
                    </li>
                  ))}
                </ul>
                {clinic.whatsapp && <p className="mt-4 text-muted">{t.clinicWhatsApp} {prettyPhone(clinic.whatsapp)}</p>}
              </div>
            </div>
            <p className="border-t border-line px-5 py-3 text-xs text-muted">
              {t.privacyNote}
            </p>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title={t.accessTitle}
              description={
                <>
                  {t.plan(m.common.plans[clinic.plan].name)}
                  {clinic.paidUntil && <> · {t.expires(formatShortDate(localDateStr(clinic.paidUntil, tz), locale))}</>}
                </>
              }
            />
            <div className="px-5 py-4">
              <ActivateClinicForm clinicId={clinic.id} currentPlan={clinic.plan} isActive={state === "activa"} />
            </div>
            <div className="flex justify-end border-t border-line px-5 py-3">
              {clinic.accessStatus === "suspendida" ? (
                <form action={unsuspendClinic}>
                  <input type="hidden" name="clinicId" value={clinic.id} />
                  <ActionButton variant="secondary">{t.unsuspend}</ActionButton>
                </form>
              ) : (
                <form action={suspendClinic}>
                  <input type="hidden" name="clinicId" value={clinic.id} />
                  <ActionButton variant="danger" confirmText={t.suspendConfirm}>
                    {t.suspend}
                  </ActionButton>
                </form>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title={t.recoverTitle} description={t.recoverDesc} />
            <div className="px-5 py-4">
              <ResetPasswordForm clinicId={clinic.id} />
            </div>
          </Card>

          <Card>
            <CardHeader title={t.notesTitle} description={t.notesDesc} />
            <form action={saveAdminNotes} className="space-y-3 px-5 py-4">
              <input type="hidden" name="clinicId" value={clinic.id} />
              <Textarea name="adminNotes" rows={4} defaultValue={clinic.adminNotes} placeholder={t.notesPlaceholder} />
              <SubmitButton variant="secondary" size="sm">
                {t.saveNotes}
              </SubmitButton>
            </form>
          </Card>

          <Card>
            <CardHeader title={t.historyTitle} />
            {data.events.length === 0 ? (
              <p className="px-5 py-4 text-sm text-muted">{t.historyEmpty(formatShortDate(localDateStr(clinic.createdAt, tz), locale))}</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {data.events.map((e) => (
                  <li key={e.id} className="px-5 py-2.5">
                    <p className="font-medium first-letter:uppercase">{t.eventKind[e.kind] ?? e.kind}</p>
                    <p className="text-muted">{e.detail}</p>
                    <p className="text-xs text-muted">{formatShortDate(localDateStr(e.createdAt, tz), locale)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

export default async function AdminClinicPage(props: PageProps<"/admin/consultorios/[id]">) {
  const { m } = await getMessages();
  return (
    <>
      <Link href="/admin" className="mb-4 inline-block text-sm text-muted hover:text-ink">
        {m.admin.clinic.back}
      </Link>
      <Suspense fallback={<SkeletonBlock className="h-96" />}>
        <Detail params={props.params} />
      </Suspense>
    </>
  );
}
