"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui";
import { useMessages } from "@/i18n/client";

const SIZE = 480;

/** Reduce la foto en el navegador (recorte cuadrado de 480 px) antes de enviarla. */
async function toSquareJpeg(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas no disponible");
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PhotoInput({ defaultValue, initials }: { defaultValue: string; initials: string }) {
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const t = useMessages().m.settings.page.photo;

  return (
    <div className="flex items-center gap-4">
      <input type="hidden" name="photoUrl" value={value} />
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt={t.alt} className="h-20 w-20 rounded-2xl object-cover ring-1 ring-line" />
      ) : (
        <div className="grid h-20 w-20 place-items-center rounded-2xl bg-brand-50 font-display text-2xl text-brand-700">{initials}</div>
      )}
      <div className="space-y-1.5">
        <div className="flex gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
            {value ? t.change : t.upload}
          </Button>
          {value && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setValue("")}>
              {t.remove}
            </Button>
          )}
        </div>
        <p className="text-xs text-muted">{t.hint}</p>
        {error && <p className="text-xs text-red-ink">{error}</p>}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setError(null);
          if (file.size > 15 * 1024 * 1024) return setError(t.tooBig);
          try {
            setValue(await toSquareJpeg(file));
          } catch {
            setError(t.unreadable);
          }
        }}
      />
    </div>
  );
}
