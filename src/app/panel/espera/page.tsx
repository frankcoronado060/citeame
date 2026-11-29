import { Suspense } from "react";
import { withdrawFromWaitlist } from "@/app/actions/panel";
import { Kpi } from "@/components/admin-bits";
import { ActionButton } from "@/components/form-bits";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getMessages } from "@/i18n/server";
import { formatMoney, prettyPhone } from "@/lib/format";
import { clinicServices, listWaitlist, patientOptions, recoveredMoney } from "@/lib/queries";
import { addDays, formatShortDate, localDateStr } from "@/lib/time";
import { AddWaitlistForm, ScheduleFromWaitlist } from "./waitlist-forms";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.panel.waitlist.title };
}

async function Waitlist() {
  const { clinic } = await requireUser();
  const { m, locale } = await getMessages();
  const t = m.panel.waitlist;
  const now = new Date();
  const tz = clinic.timezone;
  const [entries, services, patients, month, total] = await Promise.all([
    listWaitlist(clinic.id),
    clinicServices(clinic.id, true),
    patientOptions(clinic.id),
    recoveredMoney(clinic.id, new Date(now.getTime() - 30 * 86_400_000)),
    recoveredMoney(clinic.id, null),
  ]);
  const today = localDateStr(now, tz);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi label={t.onList} value={entries.length} />
        <Kpi label={t.recovered30} value={formatMoney(month.total)} hint={t.filled(month.n)} />
        <Kpi label={t.recoveredTotal} value={formatMoney(total.total)} hint={t.filled(total.n)} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <CardHeader title={t.waitingTitle} description={t.waitingDescription} />
          {entries.length === 0 ? (
            <EmptyState title={t.emptyTitle}>{t.emptyBody}</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {entries.map((w) => (
                <li key={w.id} className="space-y-2 px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">
                        {w.patientName}
                        {!w.patientConsent && <span className="ml-2 text-xs font-normal text-amber-ink">{t.noConsent}</span>}
                      </p>
                      <p className="text-sm text-muted">
                        <a href={`https://wa.me/${w.patientPhone}`} target="_blank" rel="noreferrer" className="hover:text-brand-600 hover:underline">
                          {prettyPhone(w.patientPhone)}
                        </a>
                        {" · "}
                        {w.serviceName ?? t.anyService}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {w.preferredDate && <Badge tone="blue">{formatShortDate(w.preferredDate, locale)}</Badge>}
                      <Badge>{t.slot[w.preferredSlot]}</Badge>
                      <span className="text-muted">{t.since(formatShortDate(localDateStr(w.createdAt, tz), locale))}</span>
                    </div>
                  </div>
                  {w.preference && <p className="text-sm text-muted">“{w.preference}”</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    <ScheduleFromWaitlist
                      id={w.id}
                      serviceId={w.serviceId}
                      services={services}
                      defaultDate={w.preferredDate && w.preferredDate >= today ? w.preferredDate : addDays(today, 1)}
                    />
                    <form action={withdrawFromWaitlist}>
                      <input type="hidden" name="id" value={w.id} />
                      <ActionButton variant="ghost" confirmText={t.removeConfirm}>
                        {t.remove}
                      </ActionButton>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="h-fit">
          <CardHeader title={t.addTitle} />
          <AddWaitlistForm patients={patients} services={services} />
        </Card>
      </div>
    </>
  );
}

export default async function EsperaPage() {
  const { m } = await getMessages();
  return (
    <>
      <PageHeader title={m.panel.waitlist.title} description={m.panel.waitlist.description} />
      <Suspense fallback={<SkeletonBlock className="h-96" />}>
        <Waitlist />
      </Suspense>
    </>
  );
}
