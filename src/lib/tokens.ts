import "server-only";
import { randomBytes } from "node:crypto";

/** Token largo e impredecible para el link privado de una cita. */
export function newManageToken() {
  return randomBytes(18).toString("base64url");
}

/** Dirección pública de la app (para links en WhatsApp). */
export function appUrl() {
  return (process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "");
}

/** Token del link de calendario del consultorio (más largo: da acceso a toda la agenda). */
export function newCalendarToken() {
  return randomBytes(24).toString("base64url");
}

export function calendarFeedUrl(token: string) {
  return `${appUrl()}/api/calendario/${token}`;
}

export function manageUrl(token: string) {
  return `${appUrl()}/cita/${token}`;
}
