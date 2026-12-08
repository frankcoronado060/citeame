import type { Plan } from "@/db/schema";
import type { Locale } from "@/i18n/config";
import { formatMoney, formatUsd } from "./format";

/** Planes de Citéame. Precios por validar con los primeros doctores (se definen fuera de este repositorio). */
export const PLAN_INFO: Record<Plan, { name: string; priceCop: number; description: string; features: string[] }> = {
  piloto: {
    name: "Piloto",
    priceCop: 0,
    description: "Acceso de prueba que el equipo de Citéame le da a los primeros doctores.",
    features: ["Todo lo del plan Pro", "Por el tiempo que defina Citéame"],
  },
  pro: {
    name: "Pro",
    priceCop: 130_000,
    description: "Para el médico independiente.",
    features: [
      "Página propia y agenda en línea",
      "Recepcionista con IA en WhatsApp",
      "Link para que el paciente cambie o cancele",
      "Lista de espera y plata recuperada",
    ],
  },
  consultorio: {
    name: "Consultorio",
    priceCop: 210_000,
    description: "Para el doctor que trabaja con secretaria.",
    features: ["Todo lo del plan Pro", "Usuario para la secretaria", "Soporte prioritario"],
  },
};

export const SELLABLE_PLANS: Plan[] = ["pro", "consultorio"];

/**
 * Precio de referencia en dólares para quien ve la app en inglés o francés.
 * El cobro sigue siendo en pesos con Wompi (solo cobra en COP); el banco del doctor convierte.
 */
export const PLAN_USD: Record<Plan, number> = { piloto: 0, pro: 30, consultorio: 50 };

/** Precio a mostrar: en español, pesos; en inglés y francés, dólares. */
export function planPriceLabel(plan: Plan, locale: Locale, months = 1) {
  return locale === "es" ? formatMoney(PLAN_INFO[plan].priceCop * months) : formatUsd(PLAN_USD[plan] * months, locale);
}
