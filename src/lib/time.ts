import { INTL_LOCALE, type Locale } from "@/i18n/config";
/**
 * Utilidades de fecha y hora con zona horaria del consultorio.
 * Las citas se guardan en UTC y se muestran en la zona del consultorio.
 */

type Parts = { year: number; month: number; day: number; hour: number; minute: number; weekday: number };

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function partsInTz(date: Date, timeZone: string): Parts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const map: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) map[p.type] = p.value;
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    weekday: WEEKDAY_INDEX[map.weekday] ?? 0,
  };
}

/** Diferencia en ms entre la hora local de la zona y UTC para ese instante. */
function tzOffsetMs(date: Date, timeZone: string) {
  const p = partsInTz(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return asUtc - Math.floor(date.getTime() / 60000) * 60000;
}

/** "2026-12-03" + "14:30" en la zona del consultorio → instante UTC. */
export function zonedToUtc(dateStr: string, timeStr: string, timeZone: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const offset = tzOffsetMs(new Date(guess), timeZone);
  const result = new Date(guess - offset);
  // Segunda pasada por si la zona cambia de horario justo en ese día.
  const offset2 = tzOffsetMs(result, timeZone);
  return offset2 === offset ? result : new Date(guess - offset2);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Fecha local "YYYY-MM-DD" de un instante en la zona dada. */
export function localDateStr(date: Date, timeZone: string) {
  const p = partsInTz(date, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Hora local "HH:MM". */
export function localTimeStr(date: Date, timeZone: string) {
  const p = partsInTz(date, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Suma días a una fecha "YYYY-MM-DD" sin depender de zonas horarias. */
export function addDays(dateStr: string, days: number) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Día de la semana (0 = domingo) de una fecha "YYYY-MM-DD". */
export function weekdayOf(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Lunes de la semana de una fecha "YYYY-MM-DD". */
export function mondayOf(dateStr: string) {
  const wd = weekdayOf(dateStr);
  return addDays(dateStr, wd === 0 ? -6 : 1 - wd);
}

export function timeToMinutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(min: number) {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

export const WEEKDAYS_ES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/** "jueves 3 de diciembre" (en: "Thursday, December 3"; fr: "jeudi 3 décembre"). */
export function formatLongDate(dateStr: string, locale: Locale = "es") {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** "3 dic" (en: "Dec 3"; fr: "3 déc"). */
export function formatShortDate(dateStr: string, locale: Locale = "es") {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d)))
    .replace(".", "");
}

/** "2:30 p. m." (en: "2:30 PM"; fr: "14:30"). */
export function formatTime12(timeStr: string, locale: Locale = "es") {
  const [h, m] = timeStr.split(":").map(Number);
  if (locale === "fr") return `${pad(h)}:${pad(m)}`;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  if (locale === "en") return `${h12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
  return `${h12}:${pad(m)} ${h >= 12 ? "p. m." : "a. m."}`;
}

/** Formato corto para horarios: "8 a. m.", "12:30 p. m." (en: "8 AM"; fr: "8 h", "12 h 30"). */
export function formatHourShort(timeStr: string, locale: Locale = "es") {
  const [h, m] = timeStr.split(":").map(Number);
  if (locale === "fr") return m ? `${h} h ${pad(m)}` : `${h} h`;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const suffix = locale === "en" ? (h >= 12 ? "PM" : "AM") : h >= 12 ? "p. m." : "a. m.";
  return m ? `${h12}:${pad(m)} ${suffix}` : `${h12} ${suffix}`;
}

export function isValidDateStr(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export function isValidTimeStr(s: unknown): s is string {
  return typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}
