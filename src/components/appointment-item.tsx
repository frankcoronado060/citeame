import { setAppointmentStatus } from "@/app/actions/panel";
import { ActionButton } from "@/components/form-bits";
import { Badge, STATUS_TONE, cx } from "@/components/ui";
import { getMessages } from "@/i18n/server";
import { prettyPhone } from "@/lib/format";
import type { AppointmentRow } from "@/lib/queries";
import { formatTime12, localDateStr, localTimeStr } from "@/lib/time";
import { MoveAppointment } from "./move-appointment";

function StatusForm({ id, status, label, confirmText, variant = "ghost" }: { id: string; status: string; label: string; confirmText?: string; variant?: "ghost" | "danger" | "secondary" }) {
  return (
    <form action={setAppointmentStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <ActionButton variant={variant} confirmText={status === "cancelada" ? confirmText : undefined}>
        {label}
      </ActionButton>
    </form>
  );
}

/** Acciones según el estado actual de la cita. */
export async function AppointmentActions({ appt, isPast, tz }: { appt: AppointmentRow; isPast: boolean; tz: string }) {
  const { m } = await getMessages();
  const t = m.panel.appointment;
  const s = appt.status;
  return (
    <div className="flex flex-wrap gap-1">
      {s === "pendiente" && <StatusForm id={appt.id} status="confirmada" label={t.confirm} variant="secondary" />}
      {(s === "pendiente" || s === "confirmada") && isPast && (
        <>
          <StatusForm id={appt.id} status="completada" label={t.attended} variant="secondary" />
          <StatusForm id={appt.id} status="no_asistio" label={t.noShow} />
        </>
      )}
      {(s === "pendiente" || s === "confirmada") && !isPast && (
        <MoveAppointment id={appt.id} date={localDateStr(appt.startsAt, tz)} time={localTimeStr(appt.startsAt, tz)} />
      )}
      {(s === "pendiente" || s === "confirmada") && <StatusForm id={appt.id} status="cancelada" label={t.cancel} confirmText={t.cancelConfirm} variant="danger" />}
      {(s === "cancelada" || s === "no_asistio" || s === "completada") && <StatusForm id={appt.id} status="confirmada" label={t.reactivate} />}
    </div>
  );
}

export async function AppointmentItem({ appt, tz, now, compact = false }: { appt: AppointmentRow; tz: string; now: Date; compact?: boolean }) {
  const { m, locale } = await getMessages();
  const t = m.panel.appointment;
  const isPast = appt.startsAt.getTime() <= now.getTime();
  const waPhone = appt.patientPhone.replace(/\D/g, "");
  return (
    <li className={cx("flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5", appt.status === "cancelada" && "opacity-55")}>
      <div className="w-[76px] shrink-0">
        <p className="font-mono text-[15px] font-medium tabular-nums">{formatTime12(localTimeStr(appt.startsAt, tz), locale)}</p>
        <p className="text-xs text-muted">{t.minutes(Math.round((appt.endsAt.getTime() - appt.startsAt.getTime()) / 60000))}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{appt.patientName}</p>
        <p className="truncate text-sm text-muted">
          {appt.serviceName ?? t.defaultService}
          {!compact && (
            <>
              {" · "}
              <a href={`https://wa.me/${waPhone}`} target="_blank" rel="noreferrer" className="hover:text-brand-600 hover:underline">
                {prettyPhone(appt.patientPhone)}
              </a>
            </>
          )}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {appt.source !== "panel" && <Badge tone="blue">{m.common.source[appt.source]}</Badge>}
        <Badge tone={STATUS_TONE[appt.status]}>{m.common.status[appt.status]}</Badge>
      </div>
      <div className="w-full sm:w-auto">
        <AppointmentActions appt={appt} isPast={isPast} tz={tz} />
      </div>
    </li>
  );
}
