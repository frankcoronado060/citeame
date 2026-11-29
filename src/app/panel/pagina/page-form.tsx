"use client";

import { useActionState } from "react";
import { updatePage } from "@/app/actions/panel";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { useMessages } from "@/i18n/client";
import { Field, Input, Textarea } from "@/components/ui";
import { formKey, initialFormState } from "@/lib/form";
import { PhotoInput } from "./photo-input";

type PageData = { doctorName: string; slug: string; headline: string; bio: string; photoUrl: string; instagram: string; tiktok: string; pagePublished: boolean };

export function PageForm({ page }: { page: PageData }) {
  const [state, action] = useActionState(updatePage, initialFormState);
  const t = useMessages().m.settings.page.form;
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const initials = page.doctorName
    .replace(/^(dra?\.?|doctora?)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <form key={formKey(state.values)} action={action} className="space-y-4 px-5 py-4" noValidate>
      <FormMessage state={state} />
      <Field label={t.slugLabel} htmlFor="slug" error={e.slug} hint={t.slugHint}>
        <div className="flex items-center rounded-lg border border-line-strong bg-canvas/60 pl-3 focus-within:border-brand-500">
          <span className="text-[15px] text-muted">citeame.co/</span>
          <Input id="slug" name="slug" defaultValue={v.slug ?? page.slug} className="border-0 bg-transparent pl-0.5 focus:ring-0" />
        </div>
      </Field>
      <Field label={t.headlineLabel} htmlFor="headline" error={e.headline} hint={t.headlineHint}>
        <Input id="headline" name="headline" defaultValue={v.headline ?? page.headline} maxLength={140} />
      </Field>
      <Field label={t.bioLabel} htmlFor="bio" error={e.bio} hint={t.bioHint}>
        <Textarea id="bio" name="bio" rows={6} defaultValue={v.bio ?? page.bio} maxLength={1500} />
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-medium">{t.photoLabel}</p>
        <PhotoInput defaultValue={v.photoUrl ?? page.photoUrl} initials={initials} />
        {e.photoUrl && <p className="mt-1.5 text-sm text-red-ink">{e.photoUrl}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Instagram" htmlFor="instagram" error={e.instagram}>
          <Input id="instagram" name="instagram" defaultValue={v.instagram ?? page.instagram} placeholder="@dra.anaperez" />
        </Field>
        <Field label="TikTok" htmlFor="tiktok" error={e.tiktok}>
          <Input id="tiktok" name="tiktok" defaultValue={v.tiktok ?? page.tiktok} placeholder="@dra.anaperez" />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="pagePublished" defaultChecked={state.values ? v.pagePublished === "on" : page.pagePublished} className="h-4 w-4 accent-[var(--color-brand-600)]" />
        {t.publishedLabel}
      </label>
      <div className="flex justify-end">
        <SubmitButton>{t.submit}</SubmitButton>
      </div>
    </form>
  );
}
