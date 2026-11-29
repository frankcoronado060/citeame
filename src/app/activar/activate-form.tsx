"use client";

import { useActionState } from "react";
import { activateWithCode } from "@/app/actions/auth";
import { SubmitButton } from "@/components/form-bits";
import { Field, Input } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

export function ActivateForm() {
  const { m } = useMessages();
  const t = m.auth.activate;
  const [state, action] = useActionState(activateWithCode, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label={t.codeLabel} htmlFor="accessCode" error={e.accessCode}>
        <Input
          id="accessCode"
          name="accessCode"
          defaultValue={state.values?.accessCode}
          placeholder="CITE-XXXX-XXXX"
          autoCapitalize="characters"
          className="font-mono tracking-wider"
          invalid={!!e.accessCode}
        />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingText={t.submitting}>
        {t.submit}
      </SubmitButton>
    </form>
  );
}
