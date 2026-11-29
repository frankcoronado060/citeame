"use client";

import { useActionState, useState } from "react";
import { moveAppointment } from "@/app/actions/panel";
import { useMessages } from "@/i18n/client";
import { initialFormState } from "@/lib/form";
import { SubmitButton } from "./form-bits";
import { Button, Input } from "./ui";

/** Botón "Mover" que abre un mini formulario de fecha y hora. */
export function MoveAppointment({ id, date, time }: { id: string; date: string; time: string }) {
  const { m } = useMessages();
  const t = m.panel.appointment;
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(moveAppointment, initialFormState);
  if (!open || state.ok) {
    return (
      <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setOpen(true)}>
        {state.ok ? t.moved : t.move}
      </Button>
    );
  }
  return (
    <form action={action} className="mt-1 w-full space-y-1.5">
      <input type="hidden" name="id" value={id} />
      <div className="flex gap-1">
        {/* key: React 19 reinicia el formulario tras la acción; así se conserva lo que el doctor escribió. */}
        <Input key={`d-${state.values?.date ?? date}`} type="date" name="date" defaultValue={state.values?.date ?? date} className="h-8 px-2 text-xs" aria-label={t.newDate} />
        <Input key={`t-${state.values?.time ?? time}`} type="time" name="time" step={900} defaultValue={state.values?.time ?? time} className="h-8 w-24 px-2 text-xs" aria-label={t.newTime} />
      </div>
      {state.error && <p className="text-xs text-red-ink">{state.error}</p>}
      <div className="flex gap-1">
        <SubmitButton size="sm" className="h-7 px-2 text-xs" pendingText="…">
          {m.common.save}
        </SubmitButton>
        <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setOpen(false)}>
          {m.common.cancel}
        </Button>
      </div>
    </form>
  );
}
