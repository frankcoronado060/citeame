"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signup } from "@/app/actions/auth";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { Field, Input } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

export function SignupForm() {
  const { m } = useMessages();
  const t = m.auth.signup;
  const [state, action] = useActionState(signup, initialFormState);
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <Field label={t.doctorName} htmlFor="doctorName" error={e.doctorName}>
        <Input id="doctorName" name="doctorName" placeholder={t.doctorNamePlaceholder} defaultValue={v.doctorName} invalid={!!e.doctorName} autoComplete="name" />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t.clinicName} htmlFor="clinicName" error={e.clinicName}>
          <Input id="clinicName" name="clinicName" placeholder={t.clinicNamePlaceholder} defaultValue={v.clinicName} invalid={!!e.clinicName} />
        </Field>
        <Field label={t.specialty} htmlFor="specialty" error={e.specialty}>
          <Input id="specialty" name="specialty" placeholder={t.specialtyPlaceholder} defaultValue={v.specialty} invalid={!!e.specialty} />
        </Field>
      </div>
      <Field label={t.email} htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" placeholder={t.emailPlaceholder} defaultValue={v.email} invalid={!!e.email} autoComplete="email" />
      </Field>
      <Field label={t.password} htmlFor="password" error={e.password} hint={t.passwordHint}>
        <Input id="password" name="password" type="password" invalid={!!e.password} autoComplete="new-password" />
      </Field>
      <Field label={t.accessCode} htmlFor="accessCode" error={e.accessCode} hint={t.accessCodeHint}>
        <Input id="accessCode" name="accessCode" defaultValue={v.accessCode} placeholder="CITE-XXXX-XXXX" autoCapitalize="characters" invalid={!!e.accessCode} />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingText={t.submitting}>
        {t.submit}
      </SubmitButton>
      <p className="text-center text-xs text-muted">
        {t.legalBefore}
        <Link href="/terminos" target="_blank" className="underline">
          {t.legalTerms}
        </Link>
        {t.legalMiddle}{" "}
        <Link href="/privacidad" target="_blank" className="underline">
          {t.legalPrivacy}
        </Link>
        {t.legalAfter}
      </p>
    </form>
  );
}
