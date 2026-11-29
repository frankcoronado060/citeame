import type { AccessState } from "@/lib/access";
import { Badge } from "./ui";

const ACCESS_TONE: Record<AccessState, "brand" | "amber" | "red" | "neutral"> = {
  activa: "brand",
  pendiente: "amber",
  vencida: "red",
  suspendida: "neutral",
};

/** Estado de acceso de un consultorio. `labels` viene de m.admin.access. */
export function AccessBadge({ state, labels }: { state: AccessState; labels: Record<AccessState, string> }) {
  return <Badge tone={ACCESS_TONE[state]}>{labels[state]}</Badge>;
}

export function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface px-5 py-4 shadow-[var(--shadow-card)]">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
