"use client";

import { useActionState, useState } from "react";
import { type CodesState, type TempPasswordState, activateClinic, createAccessCodes, resetOwnerPassword } from "@/app/actions/admin";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { Button, Field, Input, Select } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import type { Messages } from "@/i18n/messages";
import { initialFormState } from "@/lib/form";

function planOptions(m: Messages) {
  return [
    { value: "pro", label: m.common.plans.pro.name },
    { value: "consultorio", label: m.common.plans.consultorio.name },
    { value: "piloto", label: m.admin.forms.planPilot },
  ];
}

export function ActivateClinicForm({ clinicId, currentPlan, isActive }: { clinicId: string; currentPlan: string; isActive: boolean }) {
  const { m } = useMessages();
  const t = m.admin.forms;
  const [state, action] = useActionState(activateClinic, initialFormState);
  return (
    <form action={action} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="clinicId" value={clinicId} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.plan} htmlFor="plan">
          <Select id="plan" name="plan" defaultValue={currentPlan}>
            {planOptions(m).map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.time} htmlFor="months">
          <Select id="months" name="months" defaultValue="1">
            {[1, 2, 3, 6, 12].map((n) => (
              <option key={n} value={n}>
                {m.common.months(n)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={t.paymentNote} htmlFor="note">
        <Input id="note" name="note" placeholder={t.paymentNotePlaceholder} />
      </Field>
      <SubmitButton className="w-full" pendingText={m.common.saving}>
        {isActive ? t.extend : t.activate}
      </SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ clinicId }: { clinicId: string }) {
  const { m } = useMessages();
  const t = m.admin.forms;
  const [state, action] = useActionState<TempPasswordState, FormData>(resetOwnerPassword, initialFormState);
  const [copied, setCopied] = useState(false);
  if (state.tempPassword) {
    return (
      <div className="space-y-2 rounded-xl border border-brand-100 bg-brand-50/60 p-3 text-sm">
        <p className="text-brand-900">
          {t.tempPasswordFor} <span className="font-medium">{state.email}</span>
          {t.tempPasswordSend}
        </p>
        <div className="flex items-center justify-between gap-2 rounded-lg bg-surface px-3 py-2">
          <span className="font-mono text-base tracking-wider">{state.tempPassword}</span>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(state.tempPassword ?? "");
              setCopied(true);
            }}
          >
            {copied ? t.copiedF : t.copy}
          </Button>
        </div>
        <p className="text-xs text-muted">{t.tempPasswordAfter}</p>
      </div>
    );
  }
  return (
    <form action={action}>
      <input type="hidden" name="clinicId" value={clinicId} />
      <FormMessage state={state} />
      <SubmitButton variant="secondary" size="sm" pendingText={t.generating}>
        {t.generateTemp}
      </SubmitButton>
    </form>
  );
}

export function CreateCodesForm() {
  const { m } = useMessages();
  const t = m.admin.forms;
  const [state, action] = useActionState<CodesState, FormData>(createAccessCodes, initialFormState);
  const [copied, setCopied] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_90px_1fr] sm:items-end">
        <Field label={t.plan} htmlFor="c-plan">
          <Select id="c-plan" name="plan" defaultValue="pro">
            {planOptions(m).map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.codeTime} htmlFor="c-months">
          <Select id="c-months" name="months" defaultValue="1">
            {[1, 2, 3, 6, 12].map((n) => (
              <option key={n} value={n}>
                {m.common.months(n)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.quantity} htmlFor="c-qty">
          <Input id="c-qty" name="quantity" type="number" min={1} max={50} defaultValue={1} />
        </Field>
        <Field label={t.codeExpires} htmlFor="c-exp">
          <Select id="c-exp" name="expiresInDays" defaultValue="30">
            <option value="7">{t.days(7)}</option>
            <option value="30">{t.days(30)}</option>
            <option value="90">{t.days(90)}</option>
            <option value="0">{t.noExpiry}</option>
          </Select>
        </Field>
        <Field label={t.codeNote} htmlFor="c-note" className="sm:col-span-3">
          <Input id="c-note" name="note" placeholder={t.codeNotePlaceholder} />
        </Field>
        <SubmitButton pendingText={t.creating}>{t.createCode}</SubmitButton>
      </form>
      <FormMessage state={state} />
      {state.codes && state.codes.length > 0 && (
        <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-4">
          <p className="text-sm font-medium text-brand-900">{t.sendCode}</p>
          <ul className="mt-3 space-y-2">
            {state.codes.map((c) => (
              <li key={c} className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2">
                <span className="font-mono text-lg tracking-wider">{c}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await navigator.clipboard.writeText(c);
                    setCopied(c);
                  }}
                >
                  {copied === c ? m.common.copied : t.copy}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
