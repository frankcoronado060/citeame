"use client";

import { useActionState, useState, useTransition } from "react";
import {
  type TotpConfirm,
  type TotpSetup,
  changeAdminPassword,
  confirmTotp,
  disableTotp,
  regenerateRecoveryCodes,
  startTotpSetup,
} from "@/app/actions/admin-security";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { Button, Field, Input } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

function RecoveryCodes({ codes }: { codes: string[] }) {
  const { m } = useMessages();
  const t = m.admin.security;
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl border border-amber-ink/30 bg-amber-soft p-4">
      <p className="font-semibold text-amber-ink">{t.recoveryTitle}</p>
      <p className="mt-1 text-sm text-amber-ink/90">{t.recoveryBody}</p>
      <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm">
        {codes.map((c) => (
          <li key={c} className="rounded-md bg-surface px-2 py-1 text-center tracking-wider">
            {c}
          </li>
        ))}
      </ul>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        className="mt-3"
        onClick={async () => {
          await navigator.clipboard.writeText(codes.join("\n"));
          setCopied(true);
        }}
      >
        {copied ? t.copiedAll : t.copyAll}
      </Button>
    </div>
  );
}

export function TotpSection({ enabled, recoveryLeft }: { enabled: boolean; recoveryLeft: number }) {
  const { m } = useMessages();
  const t = m.admin.security;
  const [setup, setSetup] = useState<TotpSetup | null>(null);
  const [pending, start] = useTransition();
  const [confirmState, confirmAction] = useActionState<TotpConfirm, FormData>(confirmTotp, initialFormState);
  const [regenState, regenAction] = useActionState<TotpConfirm, FormData>(regenerateRecoveryCodes, initialFormState);
  const [disableState, disableAction] = useActionState(disableTotp, initialFormState);

  if (confirmState.recoveryCodes) {
    return (
      <div className="space-y-4">
        <FormMessage state={confirmState} />
        <RecoveryCodes codes={confirmState.recoveryCodes} />
      </div>
    );
  }

  if (enabled) {
    return (
      <div className="space-y-5">
        <p className="text-sm">
          {t.activeBefore}
          <span className="font-semibold">{recoveryLeft}</span>
          {t.activeAfter}
        </p>
        {regenState.recoveryCodes ? (
          <RecoveryCodes codes={regenState.recoveryCodes} />
        ) : (
          <form action={regenAction} className="flex flex-wrap items-end gap-2">
            <Field label={t.regenerate} htmlFor="regen-code" error={regenState.fieldErrors?.code} className="w-56">
              <Input id="regen-code" name="code" placeholder={t.appCode} inputMode="numeric" className="font-mono" />
            </Field>
            <SubmitButton variant="secondary">{t.generate}</SubmitButton>
          </form>
        )}
        <form action={disableAction} className="flex flex-wrap items-end gap-2 border-t border-line pt-4">
          <Field label={t.disableLabel} htmlFor="off-code" error={disableState.fieldErrors?.code} className="w-56">
            <Input id="off-code" name="code" placeholder={t.appCode} inputMode="numeric" className="font-mono" />
          </Field>
          <SubmitButton variant="danger">{t.disable}</SubmitButton>
        </form>
        <FormMessage state={disableState} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!setup || !setup.ok ? (
        <>
          <p className="text-sm text-muted">{t.intro}</p>
          {setup && !setup.ok && <p className="text-sm text-red-ink">{setup.error}</p>}
          <Button disabled={pending} onClick={() => start(async () => setSetup(await startTotpSetup()))}>
            {pending ? t.preparing : t.enable}
          </Button>
        </>
      ) : (
        <div className="grid gap-5 sm:grid-cols-[220px_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt={t.qrAlt} width={220} height={220} className="rounded-lg border border-line" />
          <div className="space-y-3 text-sm">
            <p>{t.step1}</p>
            <p className="text-muted">
              {t.cantScan}
              <span className="break-all font-mono text-ink">{setup.secret}</span>
            </p>
            <p>{t.step2}</p>
            <form action={confirmAction} className="flex items-end gap-2">
              <Field label={t.code} htmlFor="totp-code" error={confirmState.fieldErrors?.code} className="w-40">
                <Input id="totp-code" name="code" inputMode="numeric" autoComplete="one-time-code" className="font-mono tracking-widest" />
              </Field>
              <SubmitButton>{t.confirm}</SubmitButton>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function ChangePasswordForm() {
  const { m } = useMessages();
  const t = m.admin.security;
  const [state, action] = useActionState(changeAdminPassword, initialFormState);
  const e = state.fieldErrors ?? {};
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
        <Field label={t.repeat} htmlFor="confirm" error={e.confirm}>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" />
        </Field>
      </div>
      <SubmitButton variant="secondary">{t.change}</SubmitButton>
    </form>
  );
}
