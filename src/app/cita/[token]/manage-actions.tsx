"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelByToken, confirmByToken, rescheduleByToken, slotsForToken } from "@/app/actions/manage";
import { Button, cx } from "@/components/ui";
import { useMessages } from "@/i18n/client";
import { addDays, formatTime12, weekdayOf } from "@/lib/time";

export function ManageActions({
  token,
  today,
  openWeekdays,
  canChange,
  isPending,
}: {
  token: string;
  today: string;
  openWeekdays: number[];
  canChange: boolean;
  isPending: boolean;
}) {
  const { m, locale } = useMessages();
  const t = m.patient.manage;
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "change" | "cancel">("idle");
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dates = Array.from({ length: 28 }, (_, i) => addDays(today, i)).filter((d) => openWeekdays.includes(weekdayOf(d)));

  function chooseDate(d: string) {
    setDate(d);
    setTime(null);
    setSlots(null);
    start(async () => setSlots(await slotsForToken(token, d)));
  }

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? t.couldNotComplete);
      else {
        setMode("idle");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      {isPending && mode === "idle" && (
        <Button size="lg" className="w-full" disabled={pending} onClick={() => run(() => confirmByToken(token))}>
          {t.confirmAttendance}
        </Button>
      )}

      {canChange && mode === "idle" && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setMode("change")}>
            {t.changeDate}
          </Button>
          <Button variant="secondary" className="text-red-ink" onClick={() => setMode("cancel")}>
            {t.cancelAppointment}
          </Button>
        </div>
      )}

      {mode === "cancel" && (
        <div className="rounded-xl border border-red-ink/20 bg-red-soft/50 p-4">
          <p className="font-medium">{t.cancelQuestion}</p>
          <p className="mt-1 text-sm text-muted">{t.cancelHint}</p>
          <div className="mt-3 flex gap-2">
            <Button variant="danger" className="border border-red-ink/30" disabled={pending} onClick={() => run(() => cancelByToken(token))}>
              {pending ? t.cancelling : t.yesCancel}
            </Button>
            <Button variant="ghost" onClick={() => setMode("idle")}>
              {t.noBack}
            </Button>
          </div>
        </div>
      )}

      {mode === "change" && (
        <div className="rounded-xl border border-line p-4">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted">{t.newDay}</p>
          <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1">
            {dates.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => chooseDate(d)}
                className={cx(
                  "flex w-14 shrink-0 flex-col items-center rounded-xl border py-2",
                  d === date ? "border-brand-600 bg-brand-600 text-white" : "border-line hover:border-brand-500",
                )}
              >
                <span className="text-[11px] uppercase">{m.patient.weekdaysShort[weekdayOf(d)]}</span>
                <span className="text-lg font-semibold tabular-nums">{Number(d.slice(8))}</span>
              </button>
            ))}
          </div>
          {date && (
            <>
              <p className="mt-4 text-sm font-semibold uppercase tracking-wide text-muted">{t.newTime}</p>
              {slots === null ? (
                <p className="mt-2 text-sm text-muted">{t.searching}</p>
              ) : slots.length === 0 ? (
                <p className="mt-2 text-sm text-muted">{t.noSlots}</p>
              ) : (
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {slots.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTime(t)}
                      className={cx("h-10 rounded-lg border text-sm font-medium", t === time ? "border-brand-600 bg-brand-600 text-white" : "border-line hover:border-brand-500")}
                    >
                      {formatTime12(t, locale)}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          <div className="mt-4 flex gap-2">
            <Button disabled={!date || !time || pending} onClick={() => date && time && run(() => rescheduleByToken(token, date, time))}>
              {pending && time ? m.common.saving : t.saveChange}
            </Button>
            <Button variant="ghost" onClick={() => setMode("idle")}>
              {m.common.back}
            </Button>
          </div>
        </div>
      )}

      {error && <p className="rounded-lg bg-red-soft px-3 py-2 text-sm text-red-ink">{error}</p>}
    </div>
  );
}
