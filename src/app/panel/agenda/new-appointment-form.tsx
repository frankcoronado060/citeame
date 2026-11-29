"use client";

import { useActionState, useState } from "react";
import { createAppointment } from "@/app/actions/panel";
import { ConsentChoice } from "@/components/consent-choice";
import { FormMessage, SubmitButton, useResetOnSuccess } from "@/components/form-bits";
import { Field, Input, Select, Textarea, cx } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

type Option = { id: string; name: string; phone: string };
type ServiceOpt = { id: string; name: string; durationMin: number };

export function NewAppointmentForm({ patients, services, defaultDate }: { patients: Option[]; services: ServiceOpt[]; defaultDate: string }) {
  const { m: msg } = useMessages();
  const t = msg.panel.newAppointment;
  const [state, action] = useActionState(createAppointment, initialFormState);
  const formRef = useResetOnSuccess(state);
  const [mode, setMode] = useState<"existing" | "new">(patients.length ? "existing" : "new");
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};

  return (
    <form ref={formRef} action={action} className="space-y-4 px-5 py-4" noValidate>
      <FormMessage state={state} />

      <div className="inline-flex rounded-lg border border-line-strong p-0.5 text-sm">
        {(["existing", "new"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            disabled={m === "existing" && patients.length === 0}
            className={cx("rounded-md px-3 py-1.5 font-medium transition-colors disabled:opacity-40", mode === m ? "bg-ink text-white" : "text-muted hover:text-ink")}
          >
            {m === "existing" ? t.existingPatient : t.newPatient}
          </button>
        ))}
      </div>

      {mode === "existing" ? (
        <Field label={t.patient} htmlFor="patientId" error={e.patientId}>
          {/* key: React 19 reinicia el formulario tras la acción; así el select conserva lo elegido. */}
          <Select key={`p-${v.patientId ?? ""}`} id="patientId" name="patientId" defaultValue={v.patientId ?? ""} invalid={!!e.patientId}>
            <option value="" disabled>
              {t.choosePatient}
            </option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.phone.slice(-10)}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.name} htmlFor="newName" error={e.patientId}>
            <Input id="newName" name="newName" defaultValue={v.newName} placeholder={t.namePlaceholder} />
          </Field>
          <Field label={t.phone} htmlFor="newPhone">
            <Input id="newPhone" name="newPhone" defaultValue={v.newPhone} placeholder="300 123 4567" inputMode="tel" />
          </Field>
          <div className="sm:col-span-2">
            <ConsentChoice key={`c-${v.consent ?? ""}`} error={e.consent} defaultValue={v.consent} />
          </div>
        </div>
      )}

      <Field label={t.service} htmlFor="serviceId" error={e.serviceId}>
        <Select key={`s-${v.serviceId ?? ""}`} id="serviceId" name="serviceId" defaultValue={v.serviceId ?? services[0]?.id ?? ""} invalid={!!e.serviceId}>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.durationMin} min)
            </option>
          ))}
        </Select>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.date} htmlFor="date" error={e.date}>
          <Input id="date" name="date" type="date" defaultValue={v.date ?? defaultDate} invalid={!!e.date} />
        </Field>
        <Field label={t.time} htmlFor="time" error={e.time}>
          <Input id="time" name="time" type="time" step={900} defaultValue={v.time ?? "08:00"} invalid={!!e.time} />
        </Field>
      </div>

      <Field label={t.notes} htmlFor="notes" hint={t.notesHint}>
        <Textarea id="notes" name="notes" rows={2} defaultValue={v.notes} />
      </Field>

      {v.askOverbook === "1" && (
        <div className="space-y-2 rounded-lg bg-amber-soft px-3 py-3 text-sm">
          <p className="text-amber-ink">{t.overbookHint}</p>
          <SubmitButton name="sobrecupo" value="1" variant="secondary" className="w-full" pendingText={t.scheduling}>
            {t.overbookConfirm}
          </SubmitButton>
        </div>
      )}

      <SubmitButton className="w-full" pendingText={t.scheduling}>
        {t.submit}
      </SubmitButton>
    </form>
  );
}
