import { getLocale } from "@/i18n/server";
import { appointmentIcs } from "@/lib/calendar-feed";

/** Descarga la cita del paciente como evento de calendario (iPhone, Outlook, Android). */
export async function GET(_req: Request, ctx: RouteContext<"/cita/[token]/calendario">) {
  const { token } = await ctx.params;
  const ics = await appointmentIcs(token, await getLocale());
  if (!ics) return new Response("Not found", { status: 404 });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="cita.ics"',
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
