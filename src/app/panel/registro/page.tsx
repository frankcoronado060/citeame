import { and, desc, eq, inArray } from "drizzle-orm";
import { Suspense } from "react";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, Card, EmptyState } from "@/components/ui";
import { getDb, schema } from "@/db";
import { getMessages } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { formatShortDate, formatTime12, localDateStr, localTimeStr } from "@/lib/time";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.panel.auditLog.title };
}

/**
 * Registro de cambios del consultorio (solo lectura). No muestra el detalle de cada evento:
 * solo quién, qué, cuándo y desde dónde, sin datos de pacientes.
 */
async function AuditLog() {
  const { clinic, user } = await requireUser();
  const { m, locale } = await getMessages();
  const t = m.panel.auditLog;
  if (!can(user, "auditoria.ver")) return <p className="text-muted">{t.noAccess}</p>;

  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.auditEvents)
    .where(eq(schema.auditEvents.clinicId, clinic.id))
    .orderBy(desc(schema.auditEvents.createdAt))
    .limit(200);

  // Nombres del equipo, para mostrar quién hizo cada cambio desde el panel.
  const userIds = [...new Set(rows.filter((r) => r.actorType === "usuario" && r.actorId).map((r) => r.actorId))];
  const team = userIds.length
    ? await db
        .select({ id: schema.users.id, name: schema.users.name })
        .from(schema.users)
        .where(and(eq(schema.users.clinicId, clinic.id), inArray(schema.users.id, userIds)))
    : [];
  const names = new Map(team.map((u) => [u.id, u.name]));
  const tz = clinic.timezone;

  if (!rows.length) return <EmptyState title={t.empty} />;

  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-line text-left text-xs text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">{t.when}</th>
            <th className="px-4 py-2 font-medium">{t.who}</th>
            <th className="px-4 py-2 font-medium">{t.what}</th>
            <th className="px-4 py-2 font-medium">{t.where}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-line last:border-0">
              <td className="whitespace-nowrap px-4 py-2 tabular-nums text-muted">
                {formatShortDate(localDateStr(r.createdAt, tz), locale)} · {formatTime12(localTimeStr(r.createdAt, tz), locale)}
              </td>
              <td className="px-4 py-2">{(r.actorType === "usuario" && names.get(r.actorId)) || t.actors[r.actorType]}</td>
              <td className="px-4 py-2">
                {t.actions[r.action] ?? r.action}
                {!r.ok && (
                  <Badge tone="amber" className="ml-2">
                    {t.failed}
                  </Badge>
                )}
              </td>
              <td className="px-4 py-2 text-muted">{t.modules[r.module as keyof typeof t.modules] ?? r.module}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export default async function RegistroPage() {
  const { m } = await getMessages();
  return (
    <>
      <PageHeader title={m.panel.auditLog.title} description={m.panel.auditLog.description} />
      <Suspense fallback={<SkeletonBlock className="h-96" />}>
        <AuditLog />
      </Suspense>
    </>
  );
}
