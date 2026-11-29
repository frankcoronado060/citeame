import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { loadByToken } from "@/lib/manage";
import { Badge, Card, Logo, STATUS_TONE } from "@/components/ui";
import { getMessages } from "@/i18n/server";
import { formatCop, prettyPhone } from "@/lib/format";
import { clinicHours } from "@/lib/queries";
import { formatLongDate, formatTime12, localDateStr, localTimeStr } from "@/lib/time";
import { ManageActions } from "./manage-actions";
import { googleCalendarUrl } from "@/lib/ics";
import { manageUrl } from "@/lib/tokens";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getMessages();
  return { title: m.patient.appointment.metaTitle, robots: { index: false, follow: false } };
}

async function ManageAppointment({ params }: { params: PageProps<"/cita/[token]">["params"] }) {
  await connection();
  const { token } = await params;
  const row = await loadByToken(token);
  if (!row) notFound();
  const { appointment, clinic, service, patient } = row;
  const { m, locale } = await getMessages();
  const t = m.patient.appointment;
  const tz = clinic.timezone;
  const now = new Date();
  const hours = await clinicHours(clinic.id);
  const date = localDateStr(appointment.startsAt, tz);
  const time = localTimeStr(appointment.startsAt, tz);
  const active = appointment.status === "pendiente" || appointment.status === "confirmada";
  const isFuture = appointment.startsAt.getTime() > now.getTime();
  const canChange = active && appointment.startsAt.getTime() - now.getTime() >= clinic.cancelNoticeHours * 3600_000;
  const wa = clinic.whatsapp ? `https://wa.me/${clinic.whatsapp}` : null;

  return (
    <Card className="overflow-hidden">
      <div className="bg-brand-700 px-6 py-5 text-white">
        <p className="text-sm text-white/70">{t.hello(patient.name.split(" ")[0])}</p>
        <h1 className="mt-1 font-display text-2xl">{t.title(clinic.doctorName)}</h1>
      </div>
      <div className="space-y-5 px-6 py-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-lg font-semibold first-letter:uppercase">{formatLongDate(date, locale)}</p>
            <p className="text-2xl font-display">{formatTime12(time, locale)}</p>
            <p className="mt-1 text-sm text-muted">
              {service?.name ?? t.defaultService} · {Math.round((appointment.endsAt.getTime() - appointment.startsAt.getTime()) / 60000)} min
              {appointment.priceCop > 0 && <> · {formatCop(appointment.priceCop, m.common.priceOnRequest)}</>}
            </p>
          </div>
          <Badge tone={STATUS_TONE[appointment.status]}>{m.common.status[appointment.status]}</Badge>
        </div>

        <div className="rounded-xl bg-canvas px-4 py-3 text-sm">
          <p className="font-medium">{clinic.name}</p>
          {clinic.address && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${clinic.address} ${clinic.city}`)}`}
              target="_blank"
              rel="noreferrer"
              className="text-brand-600 hover:underline"
            >
              {clinic.address}
              {clinic.city && `, ${clinic.city}`} ↗
            </a>
          )}
        </div>

        {active && isFuture && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{t.addToCalendar}:</span>
            <a
              href={googleCalendarUrl({
                start: appointment.startsAt,
                end: appointment.endsAt,
                title: t.calendarTitle(clinic.doctorName),
                details: t.calendarDetails(service?.name ?? t.defaultService, manageUrl(token)),
                location: [clinic.name, clinic.address, clinic.city].filter(Boolean).join(", "),
              })}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center rounded-lg border border-line-strong px-3 font-medium hover:border-brand-500"
            >
              {t.addGoogle}
            </a>
            <a href={`/cita/${token}/calendario`} className="inline-flex h-9 items-center rounded-lg border border-line-strong px-3 font-medium hover:border-brand-500">
              {t.addOther}
            </a>
          </div>
        )}

        {active && isFuture ? (
          <>
            <ManageActions
              token={token}
              today={localDateStr(now, tz)}
              openWeekdays={[...new Set(hours.map((h) => h.weekday))]}
              canChange={canChange}
              isPending={appointment.status === "pendiente"}
            />
            {!canChange && (
              <p className="text-sm text-muted">
                {t.tooLate(clinic.cancelNoticeHours)}
                {wa && (
                  <>
                    {" "}
                    <a href={wa} target="_blank" rel="noreferrer" className="font-medium text-brand-600 hover:underline">
                      {t.writeWhatsapp}
                    </a>
                  </>
                )}
              </p>
            )}
          </>
        ) : appointment.status === "cancelada" ? (
          <p className="text-sm text-muted">
            {t.cancelled}{" "}
            <Link href={`/${clinic.slug}`} className="font-medium text-brand-600 hover:underline">
              {t.bookNew}
            </Link>
          </p>
        ) : null}

        {clinic.whatsapp && <p className="border-t border-line pt-4 text-xs text-muted">{t.questions(prettyPhone(clinic.whatsapp))}</p>}
      </div>
    </Card>
  );
}

async function Footer() {
  const { m } = await getMessages();
  return (
    <div className="mt-8 flex flex-col items-center gap-3">
      <Link href="/" className="flex items-center justify-center gap-2 text-xs text-muted">
        {m.patient.madeWith} <Logo className="scale-90" />
      </Link>
      <LanguageSwitcher className="text-xs" />
    </div>
  );
}

export default function CitaPage(props: PageProps<"/cita/[token]">) {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col px-4 py-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface" />}>
        <ManageAppointment params={props.params} />
      </Suspense>
      {/* El pie lee el idioma de la visita, así que va dentro de su propio Suspense. */}
      <Suspense fallback={<div className="mt-8 h-16" />}>
        <Footer />
      </Suspense>
    </div>
  );
}
