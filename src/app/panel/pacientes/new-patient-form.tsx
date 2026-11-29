"use client";

import { useActionState } from "react";
import { createPatient } from "@/app/actions/panel";
import { ConsentChoice } from "@/components/consent-choice";
import { FormMessage, SubmitButton, useResetOnSuccess } from "@/components/form-bits";
import { Field, Input, Select } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

export function NewPatientForm() {
  const { m } = useMessages();
  const t = m.panel.patients.form;
  const [state, action] = useActionState(createPatient, initialFormState);
  const ref = useResetOnSuccess(state);
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form ref={ref} action={action} className="space-y-4 px-5 py-4" noValidate>
      <FormMessage state={state} />
      <Field label={t.fullName} htmlFor="name" error={e.name}>
        <Input id="name" name="name" defaultValue={v.name} invalid={!!e.name} />
      </Field>
      <Field label={t.phone} htmlFor="phone" error={e.phone}>
        <Input id="phone" name="phone" defaultValue={v.phone} inputMode="tel" placeholder="300 123 4567" invalid={!!e.phone} />
      </Field>
      <Field label={t.email} htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" defaultValue={v.email} invalid={!!e.email} />
      </Field>
      <Field label={t.referral} htmlFor="referral">
        <Select key={`r-${v.referral ?? ""}`} id="referral" name="referral" defaultValue={v.referral ?? "otro"}>
          {Object.entries(m.common.referral).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <ConsentChoice key={`c-${v.consent ?? ""}`} error={e.consent} defaultValue={v.consent} />
      <SubmitButton className="w-full">{t.submit}</SubmitButton>
    </form>
  );
}
