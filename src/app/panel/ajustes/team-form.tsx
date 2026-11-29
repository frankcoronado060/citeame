"use client";

import { useActionState } from "react";
import { addStaff } from "@/app/actions/panel";
import { FormMessage, SubmitButton, useResetOnSuccess } from "@/components/form-bits";
import { Field, Input } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

export function AddStaffForm() {
  const [state, action] = useActionState(addStaff, initialFormState);
  const ref = useResetOnSuccess(state);
  const e = state.fieldErrors ?? {};
  const t = useMessages().m.settings.settings.teamForm;
  return (
    <form ref={ref} action={action} className="space-y-3 border-t border-line px-5 py-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t.name} htmlFor="s-name" error={e.name}>
          <Input id="s-name" name="name" defaultValue={state.values?.name} placeholder={t.namePlaceholder} />
        </Field>
        <Field label={t.email} htmlFor="s-email" error={e.email}>
          <Input id="s-email" name="email" type="email" defaultValue={state.values?.email} />
        </Field>
        <Field label={t.password} htmlFor="s-pass" error={e.password} hint={t.passwordHint}>
          <Input id="s-pass" name="password" type="password" autoComplete="new-password" />
        </Field>
      </div>
      <SubmitButton variant="secondary">{t.submit}</SubmitButton>
    </form>
  );
}
