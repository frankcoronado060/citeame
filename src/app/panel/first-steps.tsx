import Link from "next/link";
import { and, count, eq, ne } from "drizzle-orm";
import { Card } from "@/components/ui";
import { getDb, schema } from "@/db";
import type { Clinic } from "@/db/schema";
import { getMessages } from "@/i18n/server";
import type { Messages } from "@/i18n/messages";

type Step = { done: boolean; title: string; why: string; href: string; cta: string };

/** Lo que el doctor sí tiene que completar, en orden. Ceci usa estos datos para responder sin pasarle todo al doctor. */
export async function firstSteps(clinic: Clinic, t: Messages["panel"]["firstSteps"]): Promise<Step[]> {
  const db = await getDb();
  const [services, [hours], [faqs], [convs], [online], [pushes]] = await Promise.all([
    db.select({ priceCop: schema.services.priceCop }).from(schema.services).where(and(eq(schema.services.clinicId, clinic.id), eq(schema.services.active, true))),
    db.select({ n: count() }).from(schema.workingHours).where(eq(schema.workingHours.clinicId, clinic.id)),
    db.select({ n: count() }).from(schema.faqs).where(eq(schema.faqs.clinicId, clinic.id)),
    db.select({ n: count() }).from(schema.conversations).where(eq(schema.conversations.clinicId, clinic.id)),
    db.select({ n: count() }).from(schema.appointments).where(and(eq(schema.appointments.clinicId, clinic.id), ne(schema.appointments.source, "panel"))),
    db.select({ n: count() }).from(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.clinicId, clinic.id)),
  ]);
  return [
    { done: !!clinic.photoUrl && !!clinic.headline.trim(), ...t.photo, href: "/panel/pagina" },
    { done: !!clinic.address.trim(), ...t.address, href: "/panel/ajustes#consultorio" },
    { done: services.length > 0 && services.every((s) => s.priceCop > 0), ...t.prices, href: "/panel/ajustes#consultas" },
    { done: hours.n > 0, ...t.hours, href: "/panel/ajustes#horario" },
    { done: faqs.n >= 3, ...t.faqs, href: "/panel/ajustes#preguntas" },
    { done: pushes.n > 0, ...t.push, href: "/panel/ajustes#notificaciones" },
    { done: convs.n > 0, ...t.tryCeci, href: "/panel/conversaciones/simulador" },
    { done: online.n > 0, ...t.share, href: "/panel/pagina" },
  ];
}

export async function FirstSteps({ clinic }: { clinic: Clinic }) {
  const { m } = await getMessages();
  const t = m.panel.firstSteps;
  const steps = await firstSteps(clinic, t);
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;
  const pct = Math.round((done / steps.length) * 100);

  return (
    <Card className="mb-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <p className="font-semibold">{t.title}</p>
          <p className="text-sm text-muted">
            {t.progress(done, steps.length)}
          </p>
        </div>
        <div className="h-2 w-40 overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <ul className="divide-y divide-line">
        {steps.map((s) => (
          <li key={s.title} className="flex items-center gap-3 px-5 py-3">
            <span
              aria-hidden
              className={s.done ? "grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-xs text-white" : "h-6 w-6 shrink-0 rounded-full border-2 border-line-strong"}
            >
              {s.done ? "✓" : ""}
            </span>
            <div className="min-w-0 flex-1">
              <p className={s.done ? "text-sm text-muted line-through" : "text-sm font-medium"}>{s.title}</p>
              {!s.done && <p className="text-xs text-muted">{s.why}</p>}
            </div>
            {!s.done && (
              <Link href={s.href} className="shrink-0 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-medium hover:border-ink/40">
                {s.cta}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
