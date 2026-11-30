import Link from "next/link";
import { Suspense } from "react";
import { deleteFaq, deleteTimeOff, removeContact, removeStaff, toggleService } from "@/app/actions/panel";
import { ActionButton } from "@/components/form-bits";
import { LanguageSwitcher } from "@/components/language-switcher";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, Card, CardHeader, cx } from "@/components/ui";
import { getMessages } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { formatCop, prettyPhone } from "@/lib/format";
import { clinicFaqs, clinicHours, clinicServices, clinicTimeOff } from "@/lib/queries";
import { addDays, formatShortDate, formatTime12, localDateStr, localTimeStr } from "@/lib/time";
import { MyPasswordForm } from "./account-forms";
import { AddStaffForm } from "./team-form";
import { PlanCard } from "./plan-card";
import { PushSettings } from "./push-settings";
import { CalendarSettings } from "./calendar-settings";
import { can } from "@/lib/permissions";
import { calendarFeedUrl } from "@/lib/tokens";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { AddContactForm, AddFaqForm, AddServiceForm, AssistantForm, ClinicForm, HoursForm, TimeOffForm } from "./settings-forms";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.settings.settings.title };
}

const SECTIONS = ["plan", "consultorio", "horario", "consultas", "bloqueos", "asistente", "preguntas", "equipo", "notificaciones", "calendario", "cuenta"] as const;

async function Settings() {
  const { clinic, user } = await requireUser();
  const { m: msg, locale } = await getMessages();
  const t = msg.settings.settings;
  const now = new Date();
  const db = await getDb();
  const [hours, services, faqs, offs, team] = await Promise.all([
    clinicHours(clinic.id),
    clinicServices(clinic.id),
    clinicFaqs(clinic.id),
    clinicTimeOff(clinic.id, now),
    db.select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, role: schema.users.role }).from(schema.users).where(eq(schema.users.clinicId, clinic.id)),
  ]);
  const contacts = await db.select().from(schema.clinicContacts).where(eq(schema.clinicContacts.clinicId, clinic.id));
  const isOwner = user.role === "owner";
  const tz = clinic.timezone;

  return (
    <div className="space-y-6">
      {isOwner && <PlanCard clinic={clinic} now={now} />}
      <Card id="consultorio" className="scroll-mt-6">
        <CardHeader title={t.clinicTitle} description={t.clinicDescription} />
        <ClinicForm clinic={clinic} />
      </Card>

      <Card id="horario" className="scroll-mt-6">
        <CardHeader title={t.hoursTitle} description={t.hoursDescription} />
        <HoursForm hours={hours} />
      </Card>

      <Card id="consultas" className="scroll-mt-6">
        <CardHeader title={t.servicesTitle} description={t.servicesDescription} />
        <ul className="divide-y divide-line">
          {services.map((s) => (
            <li key={s.id} className={cx("flex items-center gap-4 px-5 py-3", !s.active && "opacity-55")}>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{s.name}</p>
                <p className="text-sm text-muted">
                  {s.durationMin} min · {formatCop(s.priceCop, msg.common.priceOnRequest)}
                </p>
              </div>
              {!s.active && <Badge>{t.hiddenBadge}</Badge>}
              <form action={toggleService}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="active" value={s.active ? "0" : "1"} />
                <ActionButton variant="secondary">{s.active ? t.hide : t.show}</ActionButton>
              </form>
            </li>
          ))}
        </ul>
        <AddServiceForm />
      </Card>

      <Card id="bloqueos" className="scroll-mt-6">
        <CardHeader title={t.timeOffTitle} description={t.timeOffDescription} />
        {offs.length > 0 && (
          <ul className="divide-y divide-line">
            {offs.map((o) => {
              const from = localDateStr(o.startsAt, tz);
              const startTime = localTimeStr(o.startsAt, tz);
              const endTime = localTimeStr(o.endsAt, tz);
              const fullDays = startTime === "00:00" && endTime === "00:00";
              const to = fullDays ? addDays(localDateStr(o.endsAt, tz), -1) : localDateStr(o.endsAt, tz);
              const label = fullDays
                ? from === to
                  ? formatShortDate(from, locale)
                  : `${formatShortDate(from, locale)} – ${formatShortDate(to, locale)}`
                : from === to
                  ? `${formatShortDate(from, locale)}, ${formatTime12(startTime, locale)} – ${formatTime12(endTime, locale)}`
                  : `${formatShortDate(from, locale)} ${formatTime12(startTime, locale)} – ${formatShortDate(to, locale)} ${formatTime12(endTime, locale)}`;
              return (
                <li key={o.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                  <span>
                    <span className="font-medium">{label}</span>
                    {o.reason && <span className="text-muted"> · {o.reason}</span>}
                  </span>
                  <form action={deleteTimeOff}>
                    <input type="hidden" name="id" value={o.id} />
                    <ActionButton variant="danger" confirmText={t.removeTimeOffConfirm}>
                      {t.remove}
                    </ActionButton>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
        <TimeOffForm />
      </Card>

      <Card id="asistente" className="scroll-mt-6">
        <CardHeader
          title={t.assistantTitle}
          description={t.assistantDescription}
          action={
            <Link href="/panel/conversaciones/simulador" className="text-sm font-medium text-brand-600 hover:underline">
              {t.tryIt}
            </Link>
          }
        />
        <AssistantForm clinic={clinic} />
        <div className="border-t border-line px-5 pt-4">
          <p className="text-sm font-medium">{t.personalTitle}</p>
          <p className="mt-1 text-sm text-muted">{t.personalBody}</p>
        </div>
        {contacts.length > 0 && (
          <ul className="mt-2 divide-y divide-line text-sm">
            {contacts.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                <span>
                  <span className="font-medium">{c.name}</span> <span className="text-muted">· {prettyPhone(c.phone)} · {t.contactRoles[c.role] ?? c.role}</span>
                </span>
                {isOwner && (
                  <form action={removeContact}>
                    <input type="hidden" name="id" value={c.id} />
                    <ActionButton variant="danger" confirmText={t.removeContactConfirm}>
                      {t.remove}
                    </ActionButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
        {isOwner && <AddContactForm />}
        <p className="border-t border-line px-5 py-3 text-xs text-muted">{t.assistantDisclaimer}</p>
      </Card>

      <Card id="preguntas" className="scroll-mt-6">
        <CardHeader title={t.faqTitle} description={t.faqDescription} />
        {faqs.length > 0 && (
          <ul className="divide-y divide-line">
            {faqs.map((f) => (
              <li key={f.id} className="flex items-start justify-between gap-4 px-5 py-3">
                <div>
                  <p className="font-medium">{f.question}</p>
                  <p className="mt-0.5 text-sm text-muted">{f.answer}</p>
                </div>
                <form action={deleteFaq}>
                  <input type="hidden" name="id" value={f.id} />
                  <ActionButton variant="danger" confirmText={t.deleteFaqConfirm}>
                    {msg.common.delete}
                  </ActionButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <AddFaqForm />
      </Card>

      <Card id="equipo" className="scroll-mt-6">
        <CardHeader title={t.teamTitle} description={t.teamDescription} />
        <ul className="divide-y divide-line text-sm">
          {team.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3">
              <span>
                <span className="font-medium">{m.name}</span> <span className="text-muted">· {m.email}</span>
              </span>
              <span className="flex items-center gap-2">
                <Badge tone={m.role === "owner" ? "brand" : "neutral"}>{m.role === "owner" ? t.roleDoctor : t.roleStaff}</Badge>
                {isOwner && m.role === "staff" && (
                  <form action={removeStaff}>
                    <input type="hidden" name="id" value={m.id} />
                    <ActionButton variant="danger" confirmText={t.removeStaffConfirm(m.name)}>
                      {t.remove}
                    </ActionButton>
                  </form>
                )}
              </span>
            </li>
          ))}
        </ul>
        {isOwner && clinic.plan !== "pro" ? (
          <AddStaffForm />
        ) : isOwner ? (
          <p className="border-t border-line px-5 py-3 text-sm text-muted">
            {t.staffUpsellBefore(msg.common.plans.consultorio.name)}
            <a href="#plan" className="font-medium text-brand-600 hover:underline">
              {t.staffUpsellLink}
            </a>
            .
          </p>
        ) : null}
      </Card>

      <Card id="notificaciones" className="scroll-mt-6">
        <CardHeader title={t.notificationsTitle} description={t.notificationsDescription} />
        {process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ? (
          <PushSettings publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY} />
        ) : (
          <p className="px-5 py-4 text-sm text-muted">{t.notificationsNotConfigured}</p>
        )}
      </Card>

      <Card id="calendario" className="scroll-mt-6">
        <CardHeader title={t.calendarTitle} description={t.calendarDescription} />
        <CalendarSettings
          canManage={can(user, "calendario.gestionar")}
          initialUrl={can(user, "calendario.gestionar") && clinic.calendarToken ? calendarFeedUrl(clinic.calendarToken) : null}
          initialShowNames={clinic.calendarShowNames}
        />
      </Card>

      <Card id="cuenta" className="scroll-mt-6">
        <CardHeader title={t.accountTitle} description={t.accountDescription} />
        {can(user, "auditoria.ver") && (
          <div className="border-b border-line px-5 py-3 text-sm">
            <Link href="/panel/registro" className="font-medium text-brand-600 hover:underline">
              {msg.panel.auditLog.settingsLink}
            </Link>
          </div>
        )}
        <div className="grid gap-6 px-5 py-4 md:grid-cols-2">
          <div>
            <p className="text-sm font-medium">{t.downloadTitle}</p>
            <p className="mt-1 text-sm text-muted">{t.downloadHint}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a download href="/panel/exportar?tipo=pacientes" className="inline-flex h-9 items-center rounded-lg border border-line-strong px-3 text-sm font-medium hover:border-ink/40">
                {t.downloadPatients}
              </a>
              <a download href="/panel/exportar?tipo=citas" className="inline-flex h-9 items-center rounded-lg border border-line-strong px-3 text-sm font-medium hover:border-ink/40">
                {t.downloadAppointments}
              </a>
            </div>
            <p className="mt-6 text-sm font-medium">{msg.common.language}</p>
            <LanguageSwitcher className="mt-2" />
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">{t.changePasswordTitle}</p>
            <MyPasswordForm />
          </div>
        </div>
      </Card>
    </div>
  );
}

export default async function AjustesPage() {
  const { m } = await getMessages();
  const t = m.settings.settings;
  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      <div className="grid gap-8 lg:grid-cols-[180px_1fr]">
        <nav className="hidden lg:block">
          <ul className="sticky top-8 space-y-1 text-sm">
            {SECTIONS.map((id) => (
              <li key={id}>
                <a href={`#${id}`} className="block rounded-md px-3 py-1.5 text-muted hover:bg-ink/5 hover:text-ink">
                  {t.sections[id]}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <Suspense fallback={<SkeletonBlock className="h-[600px]" />}>
          <Settings />
        </Suspense>
      </div>
    </>
  );
}
