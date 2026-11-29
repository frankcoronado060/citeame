import Link from "next/link";
import { FirstSteps } from "./first-steps";
import { Suspense } from "react";
import { AppointmentItem } from "@/components/appointment-item";
import { CopyLink } from "@/components/copy-link";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Card, CardHeader, EmptyState } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getMessages } from "@/i18n/server";
import { formatMoney } from "@/lib/format";
import { appointmentsBetween, dashboardStats, dayRange, listWaitlist, recoveredMoney, upcomingPending } from "@/lib/queries";
import { formatLongDate, formatShortDate, formatTime12, localDateStr, localTimeStr, partsInTz } from "@/lib/time";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.panel.home.metaTitle };
}

function greeting(hour: number, t: { greetingMorning: string; greetingAfternoon: string; greetingEvening: string }) {
  if (hour < 12) return t.greetingMorning;
  if (hour < 19) return t.greetingAfternoon;
  return t.greetingEvening;
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card className="px-5 py-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/panel">["searchParams"] }) {
  const { clinic } = await requireUser();
  const { m, locale } = await getMessages();
  const t = m.panel.home;
  const sp = await searchParams;
  const now = new Date();
  const tz = clinic.timezone;
  const today = localDateStr(now, tz);
  const { from, to } = await dayRange(today, tz);

  const [todays, stats, pending, waitlist, recovered] = await Promise.all([
    appointmentsBetween(clinic.id, from, to),
    dashboardStats(clinic.id, tz, now),
    upcomingPending(clinic.id, now),
    listWaitlist(clinic.id),
    recoveredMoney(clinic.id, new Date(now.getTime() - 30 * 86_400_000)),
  ]);
  const active = todays.filter((a) => a.status !== "cancelada");
  const firstName = clinic.doctorName.split(" ").slice(0, 2).join(" ");
  const totalReferrals = stats.referrals.reduce((s, r) => s + r.n, 0);

  return (
    <>
      <PageHeader
        title={`${greeting(partsInTz(now, tz).hour, t)}, ${firstName}`}
        description={<span className="inline-block first-letter:uppercase">{formatLongDate(today, locale)}</span>}
        action={
          <div className="flex items-center gap-2">
            <CopyLink path={`/${clinic.slug}`} />
            <Link href="/panel/agenda?nueva=1#nueva" className="inline-flex h-8 items-center rounded-lg bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700">
              {t.newAppointment}
            </Link>
          </div>
        }
      />

      <FirstSteps clinic={clinic} />

      {(sp.bienvenida || sp.activada) && (
        <Card className="mb-6 border-brand-100 bg-brand-50/60 px-5 py-4">
          <p className="font-semibold text-brand-900">{t.readyTitle}</p>
          <p className="mt-1 text-sm text-brand-900/80">
            {t.readyLinkBefore}
            <span className="font-mono">/{clinic.slug}</span>
            {t.readyCheckYour}
            <Link href="/panel/ajustes" className="font-medium underline">{t.readyHoursLink}</Link>
            {t.readyComplete}
            <Link href="/panel/pagina" className="font-medium underline">{t.readyPageLink}</Link>
            {t.readyShare}
          </p>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t.statToday} value={active.length} />
        <Stat label={t.statPending} value={stats.pending} hint={t.statPendingHint} />
        <Stat label={t.statNext7} value={stats.next7} />
        <Stat
          label={t.statNoShows}
          value={stats.noShowRate === null ? "—" : `${stats.noShowRate}%`}
          hint={t.statNoShowsHint}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title={t.todayTitle} description={active.length ? t.patientsCount(active.length) : undefined} />
          {todays.length === 0 ? (
            <EmptyState title={t.noAppointmentsTitle}>{t.noAppointmentsBody}</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {todays.map((a) => (
                <AppointmentItem key={a.id} appt={a} tz={tz} now={now} />
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <Link href="/panel/espera" className="block">
            <Card className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:border-brand-500">
              <div>
                <p className="text-sm text-muted">{t.recovered30}</p>
                <p className="font-display text-2xl tabular-nums">{formatMoney(recovered.total)}</p>
              </div>
              <div className="text-right text-sm">
                <p className="font-medium">{t.onWaitlist(waitlist.length)}</p>
                <p className="text-brand-600">{t.seeList}</p>
              </div>
            </Card>
          </Link>
          <Card>
            <CardHeader title={t.pendingTitle} description={t.pendingDescription} />
            {pending.length === 0 ? (
              <EmptyState title={t.allConfirmed} />
            ) : (
              <ul className="divide-y divide-line">
                {pending.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{a.patientName}</p>
                      <p className="text-muted">
                        {formatShortDate(localDateStr(a.startsAt, tz), locale)} · {formatTime12(localTimeStr(a.startsAt, tz), locale)}
                      </p>
                    </div>
                    <a
                      href={`https://wa.me/${a.patientPhone}?text=${encodeURIComponent(
                        t.confirmMessage(a.patientName.split(" ")[0], clinic.name, formatLongDate(localDateStr(a.startsAt, tz), locale), formatTime12(localTimeStr(a.startsAt, tz), locale)),
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 rounded-lg border border-line-strong px-2.5 py-1 text-xs font-medium hover:border-brand-500 hover:text-brand-700"
                    >
                      WhatsApp
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title={t.referralsTitle} description={t.referralsDescription} />
            {totalReferrals === 0 ? (
              <EmptyState title={t.noDataTitle}>{t.noDataBody}</EmptyState>
            ) : (
              <ul className="space-y-3 px-5 py-4">
                {stats.referrals.map((r) => (
                  <li key={r.referral}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{m.common.referral[r.referral]}</span>
                      <span className="tabular-nums text-muted">{r.n}</span>
                    </div>
                    <div className="h-2 rounded-full bg-canvas">
                      <div className="h-2 rounded-full bg-brand-500" style={{ width: `${(r.n / totalReferrals) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="border-t border-line px-5 py-3 text-xs text-muted">
              {t.onlineBookings(stats.onlineBookings30)}
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function PanelHome(props: PageProps<"/panel">) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-12 w-72 animate-pulse rounded-lg bg-surface" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonBlock key={i} className="h-24" />
            ))}
          </div>
          <SkeletonBlock className="h-80" />
        </div>
      }
    >
      <Dashboard searchParams={props.searchParams} />
    </Suspense>
  );
}
