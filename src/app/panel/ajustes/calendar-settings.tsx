"use client";

import { useState, useTransition } from "react";
import { createCalendarLink, disableCalendarLink, setCalendarShowNames } from "@/app/actions/calendar";
import { Button, Input } from "@/components/ui";
import { useMessages } from "@/i18n/client";

/** Link privado para ver la agenda en Google Calendar, iPhone u Outlook. */
export function CalendarSettings({ initialUrl, initialShowNames, canManage }: { initialUrl: string | null; initialShowNames: boolean; canManage: boolean }) {
  const t = useMessages().m.settings.settings.calendar;
  const [url, setUrl] = useState(initialUrl);
  const [showNames, setShowNames] = useState(initialShowNames);
  const [msg, setMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [pending, start] = useTransition();

  if (!canManage) return <p className="px-5 py-4 text-sm text-muted">{t.ownerOnly}</p>;

  const run = (fn: () => Promise<{ ok?: boolean; error?: string; message?: string; url?: string | null }>) =>
    start(async () => {
      const res = await fn();
      setMsg(res.error ?? res.message ?? null);
      if (res.ok && res.url !== undefined) setUrl(res.url);
      setConfirmRegenerate(false);
      setCopied(false);
    });

  const copy = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };

  const webcal = url?.replace(/^https?:\/\//, "webcal://");
  const google = webcal ? `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}` : null;

  return (
    <div className="space-y-4 px-5 py-4 text-sm">
      {!url ? (
        <Button onClick={() => run(createCalendarLink)} disabled={pending}>
          {pending ? t.creating : t.create}
        </Button>
      ) : (
        <>
          <div>
            <label htmlFor="calendar-url" className="font-medium">
              {t.linkLabel}
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <Input id="calendar-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="font-mono text-xs" />
              <Button variant="secondary" onClick={copy} className="shrink-0">
                {copied ? t.copied : t.copy}
              </Button>
            </div>
            <p className="mt-1.5 text-xs text-amber-ink">{t.privacyWarning}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {google && (
              <a href={google} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-lg border border-line-strong px-3 font-medium hover:border-ink/40">
                {t.addGoogle} ↗
              </a>
            )}
            {webcal && (
              <a href={webcal} className="inline-flex h-9 items-center rounded-lg border border-line-strong px-3 font-medium hover:border-ink/40">
                {t.openDevice}
              </a>
            )}
          </div>

          <div className="rounded-lg bg-canvas px-3 py-3 text-xs text-muted">
            <p className="font-medium text-ink">{t.howTitle}</p>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              <li>{t.howGoogle}</li>
              <li>{t.howApple}</li>
              <li>{t.howOutlook}</li>
            </ul>
          </div>

          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={showNames}
              disabled={pending}
              onChange={(e) => {
                const next = e.currentTarget.checked;
                setShowNames(next);
                run(() => setCalendarShowNames(next));
              }}
            />
            <span>
              <span className="font-medium">{t.showNames}</span>
              <span className="block text-xs text-muted">{t.showNamesHint}</span>
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            {confirmRegenerate ? (
              <>
                <span className="text-muted">{t.regenerateConfirm}</span>
                <Button variant="secondary" size="sm" onClick={() => run(createCalendarLink)} disabled={pending}>
                  {t.regenerate}
                </Button>
              </>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirmRegenerate(true)} disabled={pending}>
                {t.regenerate}
              </Button>
            )}
            <Button variant="danger" size="sm" onClick={() => run(disableCalendarLink)} disabled={pending}>
              {t.disable}
            </Button>
          </div>
        </>
      )}
      {msg && (
        <p className="text-muted" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}
