/** Días completos que le quedan al plan (0 = vence hoy o ya venció). null si no tiene fecha. */
export function daysLeft(paidUntil: Date | null, now = new Date()): number | null {
  if (!paidUntil) return null;
  const ms = paidUntil.getTime() - now.getTime();
  return ms <= 0 ? 0 : Math.floor(ms / 86_400_000);
}

/** El aviso de renovación sale desde 7 días antes. */
export const RENEWAL_NOTICE_DAYS = 7;

export function shouldShowRenewal(paidUntil: Date | null, now = new Date()) {
  const left = daysLeft(paidUntil, now);
  return left !== null && left <= RENEWAL_NOTICE_DAYS;
}
