"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { Field, Input } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

export function LoginForm() {
  const { m } = useMessages();
  const t = m.auth.login;
  const [state, action] = useActionState(login, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <Field label={t.email} htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" defaultValue={state.values?.email} invalid={!!e.email} autoComplete="email" />
      </Field>
      <Field label={t.password} htmlFor="password" error={e.password}>
        <Input id="password" name="password" type="password" invalid={!!e.password} autoComplete="current-password" />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingText={t.submitting}>
        {t.submit}
      </SubmitButton>
    </form>
  );
}
