import Link from "next/link";
import { Suspense } from "react";
import { AppointmentActions } from "@/components/appointment-item";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, STATUS_TONE, cx } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getMessages } from "@/i18n/server";
import { appointmentsBetween, clinicHours, clinicServices, clinicTimeOff, patientOptions } from "@/lib/queries";
import { addDays, formatShortDate, formatTime12, isValidDateStr, localDateStr, localTimeStr, mondayOf, zonedToUtc } from "@/lib/time";
import { NewAppointmentForm } from "./new-appointment-form";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.panel.agenda.title };
}

async function Agenda({ searchParams }: { searchParams: PageProps<"/panel/agenda">["searchParams"] }) {
  const { clinic } = await requireUser();
  const { m, locale } = await getMessages();
  const t = m.panel.agenda;
  const sp = await searchParams;
  const now = new Date();
  const tz = clinic.timezone;
  const today = localDateStr(now, tz);
  const anchor = typeof sp.semana === "string" && isValidDateStr(sp.semana) ? sp.semana : today;
  const monday = mondayOf(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  const [appts, hours, services, patients, offs] = await Promise.all([
    appointmentsBetween(clinic.id, zonedToUtc(monday, "00:00", tz), zonedToUtc(addDays(monday, 7), "00:00", tz)),
    clinicHours(clinic.id),
    clinicServices(clinic.id, true),
    patientOptions(clinic.id),
    clinicTimeOff(clinic.id, zonedToUtc(monday, "00:00", tz)),
  ]);

  const byDay = new Map<string, typeof appts>();
  for (const a of appts) {
    const d = localDateStr(a.startsAt, tz);
    byDay.set(d, [...(byDay.get(d) ?? []), a]);
  }
  const offDays = new Set<string>();
  for (const o of offs) {
    for (const d of days) {
      const start = zonedToUtc(d, "00:00", tz).getTime();
      if (o.startsAt.getTime() <= start && o.endsAt.getTime() >= start + 24 * 3600_000) offDays.add(d);
    }
  }
  const openWeekdays = new Set(hours.map((h) => h.weekday));
  const weekLabel = `${formatShortDate(days[0], locale)} – ${formatShortDate(days[6], locale)}`;
  const activeCount = appts.filter((a) => a.status !== "cancelada").length;

  return (
    <>
      <PageHeader
        title={t.title}
        description={t.description(weekLabel, activeCount)}
        action={
          <div className="flex items-center gap-1">
            <Link href="/panel/espera" className="mr-2 h-9 rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium leading-9 hover:border-ink/40">
              {t.waitlist}
            </Link>
            <Link href={`/panel/agenda?semana=${addDays(monday, -7)}`} className="grid h-9 w-9 place-items-center rounded-lg border border-line-strong bg-surface hover:border-ink/40" aria-label={t.prevWeek}>
              ←
            </Link>
            <Link href="/panel/agenda" className="h-9 rounded-lg border border-line-strong bg-surface px-3 text-sm font-medium leading-9 hover:border-ink/40">
              {t.today}
            </Link>
            <Link href={`/panel/agenda?semana=${addDays(monday, 7)}`} className="grid h-9 w-9 place-items-center rounded-lg border border-line-strong bg-surface hover:border-ink/40" aria-label={t.nextWeek}>
              →
            </Link>
          </div>
        }
      />

      <details id="nueva" className="group mb-6 rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]" open={sp.nueva === "1" || undefined}>
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
          <span>
            <span className="text-[15px] font-semibold">{t.newAppointment}</span>
            <span className="ml-2 text-sm text-muted">{t.newAppointmentHint}</span>
          </span>
          <span className="text-muted transition-transform group-open:rotate-45">+</span>
        </summary>
        <div className="border-t border-line">
          {services.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted">
              {t.noServicesBefore}
              <Link href="/panel/ajustes" className="text-brand-600 underline">
                {t.noServicesLink}
              </Link>
              {t.noServicesAfter}
            </p>
          ) : (
            <div className="max-w-2xl">
              <NewAppointmentForm patients={patients} services={services} defaultDate={anchor < today ? today : anchor} />
            </div>
          )}
        </div>
      </details>

      <div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {days.map((d, i) => {
            const list = byDay.get(d) ?? [];
            const isToday = d === today;
            const weekday = (i + 1) % 7;
            const closed = !openWeekdays.has(weekday) || offDays.has(d);
            return (
              <section key={d} className={cx("flex min-h-40 flex-col rounded-[var(--radius-card)] border bg-surface", isToday ? "border-brand-500 ring-2 ring-brand-100" : "border-line")}>
                <header className="flex items-baseline justify-between border-b border-line px-3 py-2">
                  <span className={cx("text-sm font-semibold", isToday && "text-brand-700")}>{t.dayShort[i]}</span>
                  <span className="text-xs text-muted">{formatShortDate(d, locale)}</span>
                </header>
                <div className="flex-1 space-y-2 p-2">
                  {closed && list.length === 0 && <p className="px-1 py-2 text-xs text-muted">{offDays.has(d) ? t.blocked : t.closed}</p>}
                  {list.map((a) => (
                    <details key={a.id} className={cx("group rounded-lg border px-2.5 py-2 text-sm", a.status === "cancelada" ? "border-dashed border-line opacity-60" : "border-line bg-canvas/50")}>
                      <summary className="cursor-pointer list-none">
                        <p className="font-mono text-xs font-medium tabular-nums text-muted">{formatTime12(localTimeStr(a.startsAt, tz), locale)}</p>
                        <p className={cx("truncate font-medium leading-snug", a.status === "cancelada" && "line-through")}>{a.patientName}</p>
                        <p className="truncate text-xs text-muted">{a.serviceName ?? m.panel.appointment.defaultService}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          <Badge tone={STATUS_TONE[a.status]}>{m.common.status[a.status]}</Badge>
                          {a.source !== "panel" && <Badge tone="blue">{m.common.source[a.source]}</Badge>}
                        </div>
                      </summary>
                      <div className="mt-2 border-t border-line pt-2">
                        <a href={`https://wa.me/${a.patientPhone}`} target="_blank" rel="noreferrer" className="mb-1.5 block text-xs text-brand-600 hover:underline">
                          {t.writeWhatsapp}
                        </a>
                        {a.manageToken && (
                          <Link href={`/cita/${a.manageToken}`} target="_blank" className="mb-1.5 block text-xs text-muted hover:text-brand-600 hover:underline">
                            {t.patientLink}
                          </Link>
                        )}
                        <AppointmentActions appt={a} isPast={a.startsAt.getTime() <= now.getTime()} tz={tz} />
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}

export default function AgendaPage(props: PageProps<"/panel/agenda">) {
  return (
    <Suspense fallback={<SkeletonBlock className="h-[480px]" />}>
      <Agenda searchParams={props.searchParams} />
    </Suspense>
  );
}
