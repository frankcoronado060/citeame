import { clinicCalendarFeed } from "@/lib/calendar-feed";
import { takeRateLimit } from "@/lib/rate-limit";

/**
 * Agenda del consultorio para Google Calendar, iPhone u Outlook (link privado, solo lectura).
 * Los calendarios consultan este link cada cierto tiempo.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/calendario/[token]">) {
  const { token } = await ctx.params;
  // Un calendario normal consulta unas pocas veces por hora; esto frena abusos con un link filtrado.
  if (!(await takeRateLimit(`calendario:${token.slice(0, 16)}`, 120, 3_600_000))) {
    return new Response("Too many requests", { status: 429 });
  }
  const ics = await clinicCalendarFeed(token);
  if (!ics) return new Response("Not found", { status: 404 });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="citeame.ics"',
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
