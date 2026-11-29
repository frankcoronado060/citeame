"use client";

import { useActionState } from "react";
import { adminLogin, setupAdmin } from "@/app/actions/admin";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { Field, Input } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

export function AdminLoginForm() {
  const { m } = useMessages();
  const t = m.admin.login;
  const [state, action] = useActionState(adminLogin, initialFormState);
  const e = state.fieldErrors ?? {};
  const needCode = state.values?.needCode === "1";
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage state={state} />
      {state.message && !state.error && <p className="rounded-lg bg-blue-soft px-3 py-2 text-sm text-blue-ink">{state.message}</p>}
      <Field label={t.email} htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" autoComplete="username" defaultValue={state.values?.email} />
      </Field>
      <Field label={t.password} htmlFor="password" error={e.password} hint={needCode ? t.passwordAgain : undefined}>
        <Input id="password" name="password" type="password" autoComplete="current-password" />
      </Field>
      {needCode && (
        <Field label={t.code} htmlFor="code" error={e.code} hint={t.codeHint}>
          <Input id="code" name="code" autoComplete="one-time-code" inputMode="text" autoFocus className="font-mono tracking-widest" />
        </Field>
      )}
      <SubmitButton className="w-full" pendingText={t.submitting}>
        {t.submit}
      </SubmitButton>
    </form>
  );
}

export function AdminSetupForm({ token }: { token: string }) {
  const { m } = useMessages();
  const t = m.admin.setup;
  const [state, action] = useActionState(setupAdmin, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <Field label={t.name} htmlFor="name" error={e.name}>
        <Input id="name" name="name" defaultValue={state.values?.name} />
      </Field>
      <Field label={m.admin.login.email} htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" autoComplete="username" defaultValue={state.values?.email} />
      </Field>
      <Field label={m.admin.login.password} htmlFor="password" error={e.password} hint={t.passwordHint}>
        <Input id="password" name="password" type="password" autoComplete="new-password" />
      </Field>
      <SubmitButton className="w-full" pendingText={t.submitting}>
        {t.submit}
      </SubmitButton>
    </form>
  );
}
