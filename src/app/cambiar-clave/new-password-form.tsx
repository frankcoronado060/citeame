"use client";

import { useActionState } from "react";
import { setNewPassword } from "@/app/actions/auth";
import { SubmitButton } from "@/components/form-bits";
import { Field, Input } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

export function NewPasswordForm() {
  const { m } = useMessages();
  const t = m.auth.changePassword;
  const [state, action] = useActionState(setNewPassword, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label={t.next} htmlFor="next" error={e.next} hint={t.nextHint}>
        <Input id="next" name="next" type="password" autoComplete="new-password" autoFocus />
      </Field>
      <Field label={t.confirm} htmlFor="confirm" error={e.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingText={t.submitting}>
        {t.submit}
      </SubmitButton>
    </form>
  );
}
