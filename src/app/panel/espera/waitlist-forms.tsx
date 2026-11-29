"use client";

import { useActionState, useState } from "react";
import { addToWaitlist, scheduleFromWaitlist } from "@/app/actions/panel";
import { FormMessage, SubmitButton, useResetOnSuccess } from "@/components/form-bits";
import { Button, Field, Input, Select } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { formKey, initialFormState } from "@/lib/form";

type Opt = { id: string; name: string };

export function AddWaitlistForm({ patients, services }: { patients: (Opt & { phone: string })[]; services: Opt[] }) {
  const { m } = useMessages();
  const t = m.panel.waitlist.form;
  const [state, action] = useActionState(addToWaitlist, initialFormState);
  const ref = useResetOnSuccess(state);
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="space-y-3 px-5 py-4" noValidate>
      <FormMessage state={state} />
      <Field label={t.patient} htmlFor="w-patient" error={e.patientId} hint={t.patientHint}>
        <Select id="w-patient" name="patientId" defaultValue="">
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
      <Field label={t.service} htmlFor="w-service">
        <Select id="w-service" name="serviceId" defaultValue={services[0]?.id ?? ""}>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.preferredDay} htmlFor="w-date">
          <Input id="w-date" name="preferredDate" type="date" />
        </Field>
        <Field label={t.slot} htmlFor="w-slot">
          <Select id="w-slot" name="preferredSlot" defaultValue="cualquiera">
            <option value="cualquiera">{t.slotAny}</option>
            <option value="manana">{t.slotMorning}</option>
            <option value="tarde">{t.slotAfternoon}</option>
          </Select>
        </Field>
      </div>
      <Field label={t.detail} htmlFor="w-pref">
        <Input id="w-pref" name="preference" placeholder={t.detailPlaceholder} />
      </Field>
      <SubmitButton className="w-full">{t.submit}</SubmitButton>
    </form>
  );
}

export function ScheduleFromWaitlist({ id, serviceId, services, defaultDate }: { id: string; serviceId: string | null; services: Opt[]; defaultDate: string }) {
  const { m } = useMessages();
  const t = m.panel.waitlist.form;
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(scheduleFromWaitlist, initialFormState);
  if (state.ok) return <span className="text-sm font-medium text-brand-700">{t.scheduled}</span>;
  if (!open) {
    return (
      <Button size="sm" onClick={() => setOpen(true)}>
        {t.giveSlot}
      </Button>
    );
  }
  return (
    <form key={formKey(state.values)} action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={id} />
      <Select name="serviceId" defaultValue={state.values?.serviceId ?? serviceId ?? services[0]?.id} className="h-9 w-44 text-sm" aria-label={t.serviceLabel}>
        {services.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
      <Input type="date" name="date" defaultValue={state.values?.date ?? defaultDate} className="h-9 w-40 text-sm" aria-label={t.dateLabel} />
      <Input type="time" name="time" step={900} defaultValue={state.values?.time ?? "08:00"} className="h-9 w-28 text-sm" aria-label={t.timeLabel} />
      <SubmitButton size="sm" pendingText={t.scheduling}>
        {t.schedule}
      </SubmitButton>
      <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
        {m.common.cancel}
      </Button>
      {state.error && <p className="w-full text-sm text-red-ink">{state.error}</p>}
    </form>
  );
}
