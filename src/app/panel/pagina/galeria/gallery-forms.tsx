"use client";

import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { addProcedure, addVideo, uploadPhoto } from "@/app/actions/gallery";
import { FormMessage, SubmitButton, useResetOnSuccess } from "@/components/form-bits";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";

type Proc = { id: string; name: string };
const MAX_SIDE = 1600;

/** Reduce la foto en el navegador (lado mayor de 1600 px) y la convierte a JPEG. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PhotoUploader({ procedures }: { procedures: Proc[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [caption, setCaption] = useState("");
  const [procedureId, setProcedureId] = useState("");
  const [showsPatient, setShowsPatient] = useState(false);
  const [consent, setConsent] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  // true mientras se suben las fotos (antes se detectaba por el texto "Subiendo…").
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { m } = useMessages();
  const t = m.settings.gallery.uploader;

  async function upload() {
    setError(null);
    if (showsPatient && !consent) return setError(t.needConsent);
    let done = 0;
    if (files.length) setUploading(true);
    for (const f of files) {
      setProgress(t.uploading(done + 1, files.length));
      try {
        const blob = await shrink(f);
        const fd = new FormData();
        fd.append("file", new File([blob], "foto.jpg", { type: "image/jpeg" }));
        fd.append("caption", caption);
        fd.append("procedureId", procedureId);
        if (showsPatient) fd.append("showsPatient", "on");
        if (consent) fd.append("patientConsent", "on");
        const res = await uploadPhoto(fd);
        if (!res.ok) {
          setError(res.error);
          break;
        }
        done++;
      } catch {
        setError(t.unreadable(f.name));
        break;
      }
    }
    setUploading(false);
    setProgress(done ? t.uploaded(done) : null);
    setFiles([]);
    setCaption("");
    setShowsPatient(false);
    setConsent(false);
    router.refresh();
  }

  return (
    <div className="space-y-3 px-5 py-4">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          setFiles(Array.from(e.target.files ?? []).slice(0, 10));
          setProgress(null);
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()}>
          {t.choose}
        </Button>
        <span className="text-sm text-muted">{files.length ? t.chosen(files.length) : t.upTo}</span>
      </div>
      {files.length > 0 && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.captionLabel} htmlFor="ph-caption">
              <Input id="ph-caption" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t.captionPlaceholder} />
            </Field>
            <Field label={t.procedureLabel} htmlFor="ph-proc">
              <Select id="ph-proc" value={procedureId} onChange={(e) => setProcedureId(e.target.value)}>
                <option value="">{t.none}</option>
                {procedures.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={showsPatient} onChange={(e) => setShowsPatient(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-brand-600)]" />
            {t.showsPatient}
          </label>
          {showsPatient && (
            <label className="flex items-start gap-2 rounded-lg bg-amber-soft px-3 py-2 text-sm text-amber-ink">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4" />
              {t.consent}
            </label>
          )}
          <Button type="button" onClick={upload} disabled={!!progress && uploading}>
            {progress && uploading ? progress : t.submit}
          </Button>
        </>
      )}
      {progress && !uploading && <p className="text-sm text-brand-700">{progress}</p>}
      {error && <p className="rounded-lg bg-red-soft px-3 py-2 text-sm text-red-ink">{error}</p>}
    </div>
  );
}

export function AddVideoForm({ procedures }: { procedures: Proc[] }) {
  const [state, action] = useActionState(addVideo, initialFormState);
  const ref = useResetOnSuccess(state);
  const e = state.fieldErrors ?? {};
  const g = useMessages().m.settings.gallery;
  const t = g.video;
  return (
    <form ref={ref} action={action} className="space-y-3 border-t border-line px-5 py-4" noValidate>
      <FormMessage state={state} />
      <Field label={t.urlLabel} htmlFor="vid-url" error={e.videoUrl} hint={t.urlHint}>
        <Input id="vid-url" name="videoUrl" defaultValue={state.values?.videoUrl} placeholder="https://www.instagram.com/reel/…" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label={g.uploader.captionLabel} htmlFor="vid-caption">
          <Input id="vid-caption" name="caption" defaultValue={state.values?.caption} />
        </Field>
        <Field label={g.uploader.procedureLabel} htmlFor="vid-proc">
          <Select key={`vp-${state.values?.procedureId ?? ""}`} id="vid-proc" name="procedureId" defaultValue={state.values?.procedureId ?? ""}>
            <option value="">{g.uploader.none}</option>
            {procedures.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <SubmitButton variant="secondary">{t.submit}</SubmitButton>
      </div>
    </form>
  );
}

export function AddProcedureForm() {
  const [state, action] = useActionState(addProcedure, initialFormState);
  const ref = useResetOnSuccess(state);
  const e = state.fieldErrors ?? {};
  const t = useMessages().m.settings.gallery.procedure;
  const v = state.values ?? {};
  return (
    <form ref={ref} action={action} className="space-y-3 border-t border-line px-5 py-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
        <Field label={t.nameLabel} htmlFor="pr-name" error={e.name}>
          <Input id="pr-name" name="name" defaultValue={v.name} placeholder={t.namePlaceholder} />
        </Field>
        <Field label={t.durationLabel} htmlFor="pr-dur">
          <Input id="pr-dur" name="durationText" defaultValue={v.durationText} placeholder={t.durationPlaceholder} />
        </Field>
        <Field label={t.priceLabel} htmlFor="pr-price" hint={t.priceHint}>
          <Input id="pr-price" name="priceFromCop" defaultValue={v.priceFromCop} inputMode="numeric" placeholder="250000" />
        </Field>
      </div>
      <Field label={t.descriptionLabel} htmlFor="pr-desc" hint={t.descriptionHint}>
        <Textarea id="pr-desc" name="description" rows={3} defaultValue={v.description} />
      </Field>
      <SubmitButton variant="secondary">{t.submit}</SubmitButton>
    </form>
  );
}
