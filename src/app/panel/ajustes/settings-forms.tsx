"use client";

import { useActionState, useState } from "react";
import { addContact, addFaq, addService, addTimeOff, saveHours, updateAssistant, updateClinic } from "@/app/actions/panel";
import { FormMessage, SubmitButton, useResetOnSuccess } from "@/components/form-bits";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { formKey, initialFormState } from "@/lib/form";

type ClinicData = {
  name: string;
  doctorName: string;
  specialty: string;
  city: string;
  address: string;
  phone: string;
  whatsapp: string;
  assistantName: string;
  assistantNotes: string;
  minNoticeMinutes: number;
  assistantEnabled: boolean;
  whatsappPhoneNumberId: string | null;
};

export function ClinicForm({ clinic }: { clinic: ClinicData }) {
  const [state, action] = useActionState(updateClinic, initialFormState);
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const t = useMessages().m.settings.settings.clinicForm;
  return (
    // key: si vuelve con error, se vuelve a montar con lo que el doctor escribió (React 19 reinicia el formulario).
    <form key={formKey(state.values)} action={action} className="space-y-4 px-5 py-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.doctorName} htmlFor="doctorName" error={e.doctorName}>
          <Input id="doctorName" name="doctorName" defaultValue={v.doctorName ?? clinic.doctorName} />
        </Field>
        <Field label={t.specialty} htmlFor="specialty" error={e.specialty}>
          <Input id="specialty" name="specialty" defaultValue={v.specialty ?? clinic.specialty} />
        </Field>
        <Field label={t.clinic} htmlFor="name" error={e.name}>
          <Input id="name" name="name" defaultValue={v.name ?? clinic.name} />
        </Field>
        <Field label={t.city} htmlFor="city" error={e.city}>
          <Input id="city" name="city" defaultValue={v.city ?? clinic.city} placeholder={t.cityPlaceholder} />
        </Field>
        <Field label={t.address} htmlFor="address" error={e.address} className="sm:col-span-2">
          <Input id="address" name="address" defaultValue={v.address ?? clinic.address} placeholder={t.addressPlaceholder} />
        </Field>
        <Field label={t.phone} htmlFor="phone" error={e.phone}>
          <Input id="phone" name="phone" defaultValue={v.phone ?? clinic.phone} inputMode="tel" />
        </Field>
        <Field label={t.whatsapp} htmlFor="whatsapp" error={e.whatsapp} hint={t.whatsappHint}>
          <Input id="whatsapp" name="whatsapp" defaultValue={v.whatsapp ?? clinic.whatsapp} inputMode="tel" placeholder="300 123 4567" />
        </Field>
      </div>
      <div className="flex justify-end">
        <SubmitButton>{t.submit}</SubmitButton>
      </div>
    </form>
  );
}

/** Orden de la semana en el formulario (lunes primero). El nombre sale de m.common.weekdays. */
const DAYS = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ d }));

type Hour = { weekday: number; start: string; end: string };

export function HoursForm({ hours }: { hours: Hour[] }) {
  const [state, action] = useActionState(saveHours, initialFormState);
  const v = state.values ?? {};
  const { m } = useMessages();
  const t = m.settings.settings.hoursForm;
  const initialOn = Object.fromEntries(DAYS.map(({ d }) => [d, hours.some((h) => h.weekday === d)]));
  const [on, setOn] = useState<Record<number, boolean>>(initialOn);

  return (
    <form key={formKey(state.values)} action={action} className="space-y-3 px-5 py-4">
      <FormMessage state={state} />
      <div className="divide-y divide-line rounded-lg border border-line">
        {DAYS.map(({ d }) => {
          const label = m.common.weekdays[d];
          const blocks = hours.filter((h) => h.weekday === d);
          return (
            <div key={d} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
              <label className="flex w-32 items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  name={`on_${d}`}
                  checked={on[d]}
                  onChange={(ev) => setOn((s) => ({ ...s, [d]: ev.target.checked }))}
                  className="h-4 w-4 accent-[var(--color-brand-600)]"
                />
                {label}
              </label>
              {on[d] ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {(["a", "b"] as const).map((b, idx) => (
                    <span key={b} className="flex items-center gap-1.5">
                      {idx === 1 && <span className="px-1 text-muted">{t.and}</span>}
                      <Input type="time" step={900} name={`${b}_start_${d}`} defaultValue={v[`${b}_start_${d}`] ?? blocks[idx]?.start ?? ""} className="h-9 w-[110px]" aria-label={t.startAria(label, idx + 1)} />
                      <span className="text-muted">{t.to}</span>
                      <Input type="time" step={900} name={`${b}_end_${d}`} defaultValue={v[`${b}_end_${d}`] ?? blocks[idx]?.end ?? ""} className="h-9 w-[110px]" aria-label={t.endAria(label, idx + 1)} />
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-sm text-muted">{t.closed}</span>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted">{t.hint}</p>
      <div className="flex justify-end">
        <SubmitButton>{t.submit}</SubmitButton>
      </div>
    </form>
  );
}

export function AddServiceForm() {
  const [state, action] = useActionState(addService, initialFormState);
  const ref = useResetOnSuccess(state);
  const e = state.fieldErrors ?? {};
  const t = useMessages().m.settings.settings.serviceForm;
  return (
    <form ref={ref} action={action} className="space-y-3 border-t border-line px-5 py-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-[1fr_110px_140px_auto] sm:items-end">
        <Field label={t.name} htmlFor="svc-name" error={e.name}>
          <Input id="svc-name" name="name" placeholder={t.namePlaceholder} defaultValue={state.values?.name} />
        </Field>
        <Field label={t.duration} htmlFor="svc-dur" error={e.durationMin}>
          <Select id="svc-dur" name="durationMin" defaultValue="30">
            {[10, 15, 20, 30, 40, 45, 60, 90, 120].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.price} htmlFor="svc-price" error={e.priceCop}>
          <Input id="svc-price" name="priceCop" inputMode="numeric" placeholder="150000" />
        </Field>
        <SubmitButton variant="secondary">{t.submit}</SubmitButton>
      </div>
    </form>
  );
}

export function TimeOffForm() {
  const [state, action] = useActionState(addTimeOff, initialFormState);
  const ref = useResetOnSuccess(state);
  const e = state.fieldErrors ?? {};
  const t = useMessages().m.settings.settings.timeOffForm;
  return (
    <form ref={ref} action={action} className="space-y-3 border-t border-line px-5 py-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-[150px_150px_1fr_auto] sm:items-end">
        <Field label={t.from} htmlFor="off-from" error={e.from}>
          <Input id="off-from" name="from" type="date" />
        </Field>
        <Field label={t.to} htmlFor="off-to" error={e.to}>
          <Input id="off-to" name="to" type="date" />
        </Field>
        <Field label={t.reason} htmlFor="off-reason">
          <Input id="off-reason" name="reason" placeholder={t.reasonPlaceholder} />
        </Field>
        <SubmitButton variant="secondary">{t.submit}</SubmitButton>
      </div>
    </form>
  );
}

export function AssistantForm({ clinic }: { clinic: ClinicData }) {
  const [state, action] = useActionState(updateAssistant, initialFormState);
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const { m } = useMessages();
  const t = m.settings.settings.assistantForm;
  return (
    <form key={formKey(state.values)} action={action} className="space-y-4 px-5 py-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.name} htmlFor="assistantName" error={e.assistantName} hint={t.nameHint}>
          <Input id="assistantName" name="assistantName" defaultValue={v.assistantName ?? clinic.assistantName} />
        </Field>
        <Field label={t.minNotice} htmlFor="minNoticeMinutes" error={e.minNoticeMinutes}>
          <Select id="minNoticeMinutes" name="minNoticeMinutes" defaultValue={v.minNoticeMinutes ?? String(clinic.minNoticeMinutes)}>
            <option value="0">{t.noticeNone}</option>
            <option value="60">{t.notice60}</option>
            <option value="120">{t.notice120}</option>
            <option value="240">{t.notice240}</option>
            <option value="720">{t.notice720}</option>
            <option value="1440">{t.notice1440}</option>
          </Select>
        </Field>
      </div>
      <Field
        label={t.notes}
        htmlFor="assistantNotes"
        error={e.assistantNotes}
        hint={t.notesHint}
      >
        <Textarea id="assistantNotes" name="assistantNotes" rows={4} defaultValue={v.assistantNotes ?? clinic.assistantNotes} />
      </Field>
      <Field
        label={t.phoneId}
        htmlFor="whatsappPhoneNumberId"
        error={e.whatsappPhoneNumberId}
        hint={t.phoneIdHint}
      >
        <Input id="whatsappPhoneNumberId" name="whatsappPhoneNumberId" defaultValue={v.whatsappPhoneNumberId ?? clinic.whatsappPhoneNumberId ?? ""} inputMode="numeric" placeholder="123456789012345" />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="assistantEnabled" defaultChecked={state.values ? v.assistantEnabled === "on" : clinic.assistantEnabled} className="h-4 w-4 accent-[var(--color-brand-600)]" />
        {t.enabled}
      </label>
      <div className="flex justify-end">
        <SubmitButton>{m.common.save}</SubmitButton>
      </div>
    </form>
  );
}

export function AddFaqForm() {
  const [state, action] = useActionState(addFaq, initialFormState);
  const ref = useResetOnSuccess(state);
  const e = state.fieldErrors ?? {};
  const t = useMessages().m.settings.settings.faqForm;
  return (
    <form ref={ref} action={action} className="space-y-3 border-t border-line px-5 py-4" noValidate>
      <FormMessage state={state} />
      <Field label={t.question} htmlFor="faq-q" error={e.question}>
        <Input id="faq-q" name="question" placeholder={t.questionPlaceholder} defaultValue={state.values?.question} />
      </Field>
      <Field label={t.answer} htmlFor="faq-a" error={e.answer}>
        <Textarea id="faq-a" name="answer" rows={2} placeholder={t.answerPlaceholder} defaultValue={state.values?.answer} />
      </Field>
      <div className="flex justify-end">
        <SubmitButton variant="secondary">{t.submit}</SubmitButton>
      </div>
    </form>
  );
}

export function AddContactForm() {
  const [state, action] = useActionState(addContact, initialFormState);
  const ref = useResetOnSuccess(state);
  const e = state.fieldErrors ?? {};
  const t = useMessages().m.settings.settings.contactForm;
  return (
    <form ref={ref} action={action} className="space-y-3 border-t border-line px-5 py-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_140px_auto] sm:items-end">
        <Field label={t.name} htmlFor="ct-name" error={e.name}>
          <Input id="ct-name" name="name" defaultValue={state.values?.name} placeholder={t.namePlaceholder} />
        </Field>
        <Field label={t.phone} htmlFor="ct-phone" error={e.phone}>
          <Input id="ct-phone" name="phone" defaultValue={state.values?.phone} inputMode="tel" placeholder="300 123 4567" />
        </Field>
        <Field label={t.role} htmlFor="ct-role">
          <Select key={`r-${state.values?.role ?? ""}`} id="ct-role" name="role" defaultValue={state.values?.role ?? "doctor"}>
            <option value="doctor">{t.roleDoctor}</option>
            <option value="secretaria">{t.roleStaff}</option>
          </Select>
        </Field>
        <SubmitButton variant="secondary">{t.submit}</SubmitButton>
      </div>
    </form>
  );
}
