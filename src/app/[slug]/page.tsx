import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Card, Logo } from "@/components/ui";
import { getMessages } from "@/i18n/server";
import { isClinicActive } from "@/lib/access";
import { RESERVED_SLUGS, prettyPhone } from "@/lib/format";
import { clinicBySlug, clinicFaqs, clinicGallery, clinicHours, clinicProcedures, clinicServices, clinicTimeOff } from "@/lib/queries";
import { Showcase } from "./showcase";
import { addDays, formatHourShort, localDateStr } from "@/lib/time";
import { BookingWidget } from "./booking-widget";
import { whatsappRemindersOn } from "@/lib/reminders";

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const { m } = await getMessages();
  const clinic = RESERVED_SLUGS.has(slug) ? null : await clinicBySlug(slug);
  if (!clinic) return { title: m.patient.doctor.notFoundTitle };
  return {
    title: `${clinic.doctorName} · ${clinic.specialty}`,
    description: clinic.headline || m.patient.doctor.metaDescription(clinic.doctorName),
  };
}

function initials(name: string) {
  return name
    .replace(/^(dra?\.?|doctora?)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

async function DoctorPage({ params }: { params: PageProps<"/[slug]">["params"] }) {
  // Página siempre dinámica: la disponibilidad depende de la hora actual y de la base de datos.
  await connection();
  const { slug } = await params;
  if (RESERVED_SLUGS.has(slug)) notFound();
  const clinic = await clinicBySlug(slug);
  if (!clinic) notFound();
  const { m, locale } = await getMessages();
  const t = m.patient.doctor;

  const now = new Date();
  const tz = clinic.timezone;
  const [services, hours, faqs, offs, procedures, gallery] = await Promise.all([
    clinicServices(clinic.id, true),
    clinicHours(clinic.id),
    clinicFaqs(clinic.id),
    clinicTimeOff(clinic.id, now),
    clinicProcedures(clinic.id, true),
    clinicGallery(clinic.id),
  ]);
  const today = localDateStr(now, tz);

  // Días completamente bloqueados en las próximas 4 semanas (para deshabilitarlos en el calendario).
  const blockedDates: string[] = [];
  for (const o of offs) {
    let d = localDateStr(o.startsAt, tz);
    const last = addDays(localDateStr(o.endsAt, tz), -1);
    while (d <= last) {
      blockedDates.push(d);
      d = addDays(d, 1);
    }
  }

  const hoursByDay = [1, 2, 3, 4, 5, 6, 0].map((wd) => ({
    wd,
    blocks: hours.filter((h) => h.weekday === wd),
  }));
  const bookable = clinic.pagePublished && services.length > 0 && isClinicActive(clinic);

  return (
    <div className="min-h-screen">
      <div className="h-40 bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 sm:h-52" />
      <div className="mx-auto -mt-24 max-w-5xl px-4 pb-16 sm:-mt-28">
        <div className="grid gap-6 lg:grid-cols-[1fr_440px] lg:items-start">
          {/* Perfil */}
          <div className="space-y-6">
            <Card className="p-6 sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                {clinic.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={clinic.photoUrl} alt={clinic.doctorName} className="h-28 w-28 shrink-0 rounded-2xl object-cover ring-4 ring-surface" />
                ) : (
                  <div className="grid h-28 w-28 shrink-0 place-items-center rounded-2xl bg-brand-50 font-display text-4xl text-brand-700 ring-4 ring-surface">
                    {initials(clinic.doctorName)}
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium text-brand-600">{clinic.specialty}</p>
                  <h1 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">{clinic.doctorName}</h1>
                  {clinic.headline && <p className="mt-2 text-muted">{clinic.headline}</p>}
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {clinic.instagram && (
                      <a href={`https://instagram.com/${clinic.instagram}`} target="_blank" rel="noreferrer" className="text-muted hover:text-ink">
                        Instagram @{clinic.instagram}
                      </a>
                    )}
                    {clinic.tiktok && (
                      <a href={`https://tiktok.com/@${clinic.tiktok}`} target="_blank" rel="noreferrer" className="text-muted hover:text-ink">
                        TikTok @{clinic.tiktok}
                      </a>
                    )}
                  </div>
                </div>
              </div>
              {clinic.bio && <p className="mt-6 whitespace-pre-line leading-relaxed text-ink/85">{clinic.bio}</p>}
            </Card>

            <Showcase procedures={procedures} items={gallery} />

            <div className="grid gap-6 sm:grid-cols-2">
              <Card className="p-6">
                <h2 className="font-semibold">{t.whereTitle}</h2>
                <p className="mt-2 text-sm text-muted">
                  {clinic.name}
                  {clinic.address && (
                    <>
                      <br />
                      {clinic.address}
                    </>
                  )}
                  {clinic.city && (
                    <>
                      <br />
                      {clinic.city}
                    </>
                  )}
                </p>
                {clinic.address && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${clinic.address} ${clinic.city}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline"
                  >
                    {t.viewMap}
                  </a>
                )}
                {clinic.whatsapp && <p className="mt-3 text-sm text-muted">WhatsApp: {prettyPhone(clinic.whatsapp)}</p>}
              </Card>
              <Card className="p-6">
                <h2 className="font-semibold">{t.hoursTitle}</h2>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {hoursByDay.map(({ wd, blocks }) => (
                    <li key={wd} className="flex justify-between gap-3">
                      <span className="text-muted">{m.common.weekdays[wd]}</span>
                      <span className="text-right tabular-nums">
                        {blocks.length ? (
                          blocks.map((b) => (
                            <span key={b.id} className="block whitespace-nowrap">
                              {formatHourShort(b.start, locale)} – {formatHourShort(b.end, locale)}
                            </span>
                          ))
                        ) : (
                          <span className="text-muted">{t.closed}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>

            {faqs.length > 0 && (
              <Card className="p-6">
                <h2 className="font-semibold">{t.faqTitle}</h2>
                <div className="mt-3 divide-y divide-line">
                  {faqs.map((f) => (
                    <details key={f.id} className="group py-3">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                        {f.question}
                        <span className="text-muted transition-transform group-open:rotate-45">+</span>
                      </summary>
                      <p className="mt-2 text-sm leading-relaxed text-muted">{f.answer}</p>
                    </details>
                  ))}
                </div>
              </Card>
            )}
          </div>

          {/* Reserva */}
          <Card id="agendar" className="scroll-mt-6 overflow-hidden lg:sticky lg:top-6">
            <div className="border-b border-line bg-canvas/50 px-5 py-4">
              <h2 className="font-display text-xl">{t.bookTitle}</h2>
              <p className="text-sm text-muted">{t.bookSubtitle}</p>
            </div>
            {bookable ? (
              <BookingWidget
                slug={clinic.slug}
                services={services.map(({ id, name, durationMin, priceCop }) => ({ id, name, durationMin, priceCop }))}
                today={today}
                openWeekdays={[...new Set(hours.map((h) => h.weekday))]}
                blockedDates={blockedDates}
                doctorName={clinic.doctorName}
                clinicName={clinic.name}
                whatsapp={clinic.whatsapp}
                remindersOn={whatsappRemindersOn(clinic)}
              />
            ) : (
              <p className="px-5 py-8 text-center text-sm text-muted">
                {t.notBookable}
                {clinic.whatsapp && <>{t.writeWhatsapp(prettyPhone(clinic.whatsapp))}</>}
              </p>
            )}
          </Card>
        </div>

        <footer className="mt-12 flex flex-col items-center gap-3">
          <Link href="/" className="flex items-center gap-2 text-xs text-muted hover:text-ink">
            {m.patient.madeWith} <Logo className="scale-90" />
          </Link>
          <LanguageSwitcher className="text-xs" />
        </footer>
      </div>
    </div>
  );
}

export default function Page(props: PageProps<"/[slug]">) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <div className="h-40 bg-brand-600 sm:h-52" />
        </div>
      }
    >
      <DoctorPage params={props.params} />
    </Suspense>
  );
}
