"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { type BookingResult, bookAppointment, fetchSlots } from "@/app/actions/public";
import { Button, Field, Input, Select, cx } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { formatCop } from "@/lib/format";
import { addDays, formatLongDate, formatTime12, weekdayOf } from "@/lib/time";

type Service = { id: string; name: string; durationMin: number; priceCop: number };

const DAYS_AHEAD = 28;

export function BookingWidget({
  slug,
  services,
  today,
  openWeekdays,
  blockedDates,
  doctorName,
  clinicName,
  whatsapp,
  remindersOn = false,
}: {
  slug: string;
  services: Service[];
  today: string;
  openWeekdays: number[];
  blockedDates: string[];
  doctorName: string;
  clinicName: string;
  whatsapp: string;
  /** Solo se promete el recordatorio por WhatsApp cuando de verdad se va a enviar. */
  remindersOn?: boolean;
}) {
  const { m, locale } = useMessages();
  const t = m.patient.booking;
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [loadingSlots, startLoading] = useTransition();
  const [submitting, startSubmit] = useTransition();
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [done, setDone] = useState<Extract<BookingResult, { ok: true }> | null>(null);

  const service = services.find((s) => s.id === serviceId);
  const blocked = new Set(blockedDates);
  const dates = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i));
  const isOpen = (d: string) => openWeekdays.includes(weekdayOf(d)) && !blocked.has(d);

  function loadSlots(nextDate: string | null, nextServiceId: string) {
    setTime(null);
    setSlots(null);
    if (!nextDate || !nextServiceId) return;
    startLoading(async () => {
      setSlots(await fetchSlots(slug, nextServiceId, nextDate));
    });
  }

  function chooseService(id: string) {
    setServiceId(id);
    loadSlots(date, id);
  }

  function chooseDate(d: string) {
    setDate(d);
    loadSlots(d, serviceId);
  }

  if (done) {
    const first = doctorName.split(" ").slice(0, 2).join(" ");
    return (
      <div className="px-6 py-10 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-2xl text-brand-600">✓</div>
        <h3 className="mt-4 font-display text-2xl">{t.doneTitle}</h3>
        <p className="mt-2 text-muted">
          {done.serviceName} {t.with} {first}
          <br />
          <span className="font-medium text-ink">{formatLongDate(done.date, locale)}</span> {t.at}{" "}
          <span className="font-medium text-ink">{formatTime12(done.time, locale)}</span>
        </p>
        {remindersOn && <p className="mx-auto mt-4 max-w-xs text-sm text-muted">{t.doneWhatsapp}</p>}
        <Link
          href={`/cita/${done.manageToken}`}
          className="mt-5 inline-flex h-10 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
        >
          {t.manageLink}
        </Link>
        <p className="mx-auto mt-2 max-w-xs text-xs text-muted">{t.saveLink}</p>
        <a href={`/cita/${done.manageToken}/calendario`} className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline">
          📅 {t.addToCalendar}
        </a>
        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(t.waMessage(clinicName, formatLongDate(done.date, locale), formatTime12(done.time, locale)))}`}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-flex h-10 items-center rounded-lg border border-line-strong px-4 text-sm font-medium hover:border-brand-500"
          >
            {t.writeClinic}
          </a>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* 1. Tipo de consulta */}
      <section className="border-b border-line px-5 py-5">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{t.step1}</h3>
        <div className="mt-3 grid gap-2">
          {services.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => chooseService(s.id)}
              className={cx(
                "flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors",
                s.id === serviceId ? "border-brand-500 bg-brand-50/70 ring-1 ring-brand-500" : "border-line hover:border-line-strong",
              )}
            >
              <span>
                <span className="block font-medium">{s.name}</span>
                <span className="text-sm text-muted">{s.durationMin} min</span>
              </span>
              <span className="text-sm font-medium">{formatCop(s.priceCop, m.common.priceOnRequest)}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 2. Día */}
      <section className="border-b border-line px-5 py-5">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{t.step2}</h3>
        <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:thin]">
          {dates.map((d) => {
            const open = isOpen(d);
            const selected = d === date;
            return (
              <button
                key={d}
                type="button"
                disabled={!open}
                onClick={() => chooseDate(d)}
                className={cx(
                  "flex w-14 shrink-0 flex-col items-center rounded-xl border py-2 transition-colors",
                  selected ? "border-brand-600 bg-brand-600 text-white" : open ? "border-line hover:border-brand-500" : "border-transparent text-muted/50",
                )}
              >
                <span className="text-[11px] uppercase">{m.patient.weekdaysShort[weekdayOf(d)]}</span>
                <span className="text-lg font-semibold tabular-nums">{Number(d.slice(8))}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Hora */}
      <section className="border-b border-line px-5 py-5">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{t.step3}</h3>
        {!date ? (
          <p className="mt-3 text-sm text-muted">{t.pickDayFirst}</p>
        ) : loadingSlots || slots === null ? (
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-canvas" />
            ))}
          </div>
        ) : slots.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{t.noSlots}</p>
        ) : (
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTime(t)}
                className={cx(
                  "h-10 rounded-lg border text-sm font-medium tabular-nums transition-colors",
                  t === time ? "border-brand-600 bg-brand-600 text-white" : "border-line hover:border-brand-500",
                )}
              >
                {formatTime12(t, locale)}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 4. Datos */}
      <form
        className="space-y-4 px-5 py-5"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!date || !time || !service) return;
          const fd = new FormData(ev.currentTarget);
          setError(null);
          startSubmit(async () => {
            const res = await bookAppointment({
              slug,
              serviceId,
              date,
              time,
              name: String(fd.get("name") ?? ""),
              phone: String(fd.get("phone") ?? ""),
              referral: String(fd.get("referral") ?? "otro"),
              consent: fd.get("consent") === "on" ? "on" : "",
              website: String(fd.get("website") ?? ""),
            });
            if (res.ok) setDone(res);
            else {
              setError({ msg: res.error, field: res.field });
              if (res.slotTaken) {
                setTime(null);
                setSlots(await fetchSlots(slug, serviceId, date));
              }
            }
          });
        }}
      >
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{t.step4}</h3>
        {/* Campo trampa: las personas no lo ven; los robots que llenan todo, sí. */}
        <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            No llenar
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.nameLabel} htmlFor="name" error={error?.field === "name" ? error.msg : undefined}>
            <Input id="name" name="name" autoComplete="name" required />
          </Field>
          <Field label={t.phoneLabel} htmlFor="phone" error={error?.field === "phone" ? error.msg : undefined}>
            <Input id="phone" name="phone" inputMode="tel" autoComplete="tel" placeholder="300 123 4567" required />
          </Field>
        </div>
        <Field label={t.referralLabel} htmlFor="referral">
          <Select id="referral" name="referral" defaultValue="instagram">
            {Object.entries(m.common.referral).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <label className="flex items-start gap-2 text-sm text-muted">
          <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 accent-[var(--color-brand-600)]" />
          <span>
            {t.consentBefore(clinicName)}{" "}
            <Link href="/privacidad" target="_blank" className="underline">
              {t.consentLink}
            </Link>{" "}
            {t.consentAfter}
          </span>
        </label>
        {error && !["name", "phone"].includes(error.field ?? "") && (
          <p className="rounded-lg bg-red-soft px-3 py-2 text-sm text-red-ink" role="alert">
            {error.msg}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={!date || !time || submitting}>
          {submitting ? t.submitting : date && time ? t.submitAt(formatTime12(time, locale)) : t.pickDayTime}
        </Button>
      </form>
    </div>
  );
}
