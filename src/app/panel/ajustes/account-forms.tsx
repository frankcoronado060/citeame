"use client";

import { useActionState } from "react";
import { changeMyPassword } from "@/app/actions/panel";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { Field, Input } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

export function MyPasswordForm() {
  const [state, action] = useActionState(changeMyPassword, initialFormState);
  const e = state.fieldErrors ?? {};
  const t = useMessages().m.settings.settings.passwordForm;
  return (
    <form action={action} className="space-y-3" noValidate>
      <FormMessage state={state} />
      <Field label={t.current} htmlFor="current" error={e.current}>
        <Input id="current" name="current" type="password" autoComplete="current-password" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t.next} htmlFor="next" error={e.next}>
          <Input id="next" name="next" type="password" autoComplete="new-password" />
        </Field>
        <Field label={t.confirm} htmlFor="confirm" error={e.confirm}>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" />
        </Field>
      </div>
      <SubmitButton variant="secondary">{t.submit}</SubmitButton>
    </form>
  );
}
