"use client";

import { useActionState } from "react";
import { requestPasswordReset, resetPassword } from "@/app/actions/recover";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { Field, Input } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

export function RequestResetForm() {
  const { m } = useMessages();
  const t = m.email.request;
  const [state, action] = useActionState(requestPasswordReset, initialFormState);
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label={t.email} htmlFor="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} invalid={!!state.fieldErrors?.email} required />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingText={t.sending}>
        {t.submit}
      </SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const { m } = useMessages();
  const t = m.email.reset;
  const [state, action] = useActionState(resetPassword, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <Field label={t.password} htmlFor="password" error={e.password}>
        <Input id="password" name="password" type="password" autoComplete="new-password" invalid={!!e.password} required />
      </Field>
      <Field label={t.confirm} htmlFor="confirm" error={e.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" invalid={!!e.confirm} required />
      </Field>
      <SubmitButton size="lg" className="w-full">
        {t.submit}
      </SubmitButton>
    </form>
  );
}
