"use client";

import { useMessages } from "@/i18n/client";
import { FieldError } from "./ui";

/** Elección obligatoria al crear un paciente a mano (Ley 1581). */
export function ConsentChoice({ error, defaultValue }: { error?: string; defaultValue?: string }) {
  const { m } = useMessages();
  const t = m.panel.consent;
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{t.legend}</legend>
      <div className="space-y-2">
        <label className="flex items-start gap-2 rounded-lg border border-line px-3 py-2 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50/60">
          <input type="radio" name="consent" value="presencial" defaultChecked={defaultValue === "presencial"} className="mt-0.5 accent-[var(--color-brand-600)]" />
          <span>
            <span className="font-medium">{t.inPersonTitle}</span>
            <span className="block text-muted">{t.inPersonBody}</span>
          </span>
        </label>
        <label className="flex items-start gap-2 rounded-lg border border-line px-3 py-2 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50/60">
          <input type="radio" name="consent" value="whatsapp" defaultChecked={defaultValue === "whatsapp"} className="mt-0.5 accent-[var(--color-brand-600)]" />
          <span>
            <span className="font-medium">{t.whatsappTitle}</span>
            <span className="block text-muted">{t.whatsappBody}</span>
          </span>
        </label>
      </div>
      <FieldError>{error}</FieldError>
    </fieldset>
  );
}
