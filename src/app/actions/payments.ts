"use server";

import { redirect } from "next/navigation";
import { can } from "@/lib/permissions";
import { z } from "zod";
import { SELLABLE_PLANS } from "@/lib/plans";
import { accessState } from "@/lib/access";
import { getMessages } from "@/i18n/server";
import { requireAccount } from "@/lib/auth";
import type { FormState } from "@/lib/form";
import { createPayment, PAYABLE_MONTHS } from "@/lib/payments";
import { appUrl } from "@/lib/tokens";
import { checkoutUrl, wompiConfig } from "@/lib/wompi";

const schema = z.object({
  plan: z.enum(SELLABLE_PLANS as [string, ...string[]]),
  months: z.coerce.number().refine((m) => (PAYABLE_MONTHS as readonly number[]).includes(m)),
});

/** Crea el pago y manda al doctor al checkout de Wompi. */
export async function startCheckout(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic, user } = await requireAccount();
  const { m } = await getMessages();
  const t = m.auth.errors;
  const cfg = wompiConfig();
  if (!cfg) return { error: t.paymentsUnavailable };
  if (accessState(clinic) === "suspendida") return { error: t.paymentSuspended };
  if (!can(user, "plan.pagar")) return { error: t.paymentOwnerOnly };
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: t.paymentInvalid };

  const payment = await createPayment(clinic.id, parsed.data.plan as (typeof SELLABLE_PLANS)[number], parsed.data.months);
  // El link de pago vence en 1 hora: así el precio no queda abierto para siempre.
  const expirationTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  redirect(
    checkoutUrl(cfg, {
      reference: payment.reference,
      amountInCents: payment.amountCop * 100,
      // Wompi rechaza (403) una dirección de regreso a localhost: en desarrollo se omite y se
      // revisa el pago a mano en /activar/resultado?id=<transacción>.
      redirectUrl: appUrl().startsWith("https://") ? `${appUrl()}/activar/resultado` : undefined,
      email: user.email,
      fullName: clinic.doctorName,
      expirationTime,
    }),
  );
}
