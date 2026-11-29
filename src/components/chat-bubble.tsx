import { cx } from "./ui";

/**
 * Burbuja estilo WhatsApp. El paciente va a la izquierda; asistente y consultorio a la derecha.
 * `label`: nombre del remitente en el idioma de la visita (m.panel.conversations.role[role]).
 */
export function ChatBubble({ role, body, time, label }: { role: string; body: string; time?: string; label?: string }) {
  if (role === "sistema") {
    return (
      <div className="my-2 text-center">
        <span className="rounded-full bg-ink/5 px-3 py-1 text-xs text-muted">{body}</span>
      </div>
    );
  }
  const mine = role !== "paciente";
  return (
    <div className={cx("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cx(
          "max-w-[80%] rounded-2xl px-3.5 py-2 text-[14px] leading-relaxed shadow-sm",
          mine ? "rounded-br-md" : "rounded-bl-md bg-surface",
          role === "asistente" && "bg-brand-50",
          role === "doctor" && "bg-blue-soft",
        )}
      >
        {mine && <p className="mb-0.5 text-[11px] font-medium text-muted">{label}</p>}
        <p className="whitespace-pre-line">{body.replace(/\*(.+?)\*/g, "$1")}</p>
        {time && <p className="mt-0.5 text-right text-[10px] text-muted">{time}</p>}
      </div>
    </div>
  );
}

/** Color de cada estado de conversación. Los nombres están en m.panel.conversations.status. */
export const CONVERSATION_TONE: Record<string, "red" | "amber" | "blue" | "brand"> = {
  urgente: "red",
  pasada_a_doctor: "amber",
  tomada_por_humano: "blue",
  ia: "brand",
};
