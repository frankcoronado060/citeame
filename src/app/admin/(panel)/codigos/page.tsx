import Link from "next/link";
import { Suspense } from "react";
import { revokeAccessCode } from "@/app/actions/admin";
import { ActionButton } from "@/components/form-bits";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui";
import { requireAdmin } from "@/lib/admin-auth";
import { listAccessCodes } from "@/lib/admin-queries";
import { getMessages } from "@/i18n/server";
import { formatShortDate, localDateStr } from "@/lib/time";
import { CreateCodesForm } from "../admin-forms";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.admin.meta.codes };
}

const TZ = "America/Bogota";

async function Codes() {
  await requireAdmin();
  const { m, locale } = await getMessages();
  const t = m.admin.codes;
  const now = new Date();
  const codes = await listAccessCodes();
  return (
    <Card className="mt-6 overflow-hidden">
      <CardHeader title={t.listTitle} />
      {codes.length === 0 ? (
        <EmptyState title={t.empty} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-canvas/60 text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">{t.colCode}</th>
                <th className="px-3 py-2.5 font-medium">{t.colActivates}</th>
                <th className="px-3 py-2.5 font-medium">{t.colNote}</th>
                <th className="px-3 py-2.5 font-medium">{t.colStatus}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {codes.map((c) => {
                const expired = !c.usedAt && c.expiresAt && c.expiresAt < now;
                return (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-mono tracking-wider">{c.code}</td>
                    <td className="px-3 py-3">
                      {m.common.plans[c.plan].name} · {m.common.months(c.months)}
                    </td>
                    <td className="max-w-xs truncate px-3 py-3 text-muted">{c.note || "—"}</td>
                    <td className="px-3 py-3">
                      {c.revoked ? (
                        <Badge>{t.revoked}</Badge>
                      ) : c.usedAt ? (
                        <span>
                          <Badge tone="brand">{t.used}</Badge>{" "}
                          {c.usedById && (
                            <Link href={`/admin/consultorios/${c.usedById}`} className="text-xs text-brand-600 hover:underline">
                              {c.usedByName}
                            </Link>
                          )}
                        </span>
                      ) : expired ? (
                        <Badge tone="red">{t.expired}</Badge>
                      ) : (
                        <span className="text-xs text-muted">
                          <Badge tone="amber">{t.unused}</Badge> {c.expiresAt ? t.expires(formatShortDate(localDateStr(c.expiresAt, TZ), locale)) : t.noExpiry}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!c.usedAt && !c.revoked && (
                        <form action={revokeAccessCode}>
                          <input type="hidden" name="id" value={c.id} />
                          <ActionButton variant="danger" confirmText={t.revokeConfirm}>
                            {t.revoke}
                          </ActionButton>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default async function CodigosPage() {
  const { m } = await getMessages();
  return (
    <>
      <PageHeader title={m.admin.codes.title} description={m.admin.codes.description} />
      <Card className="p-5">
        <CreateCodesForm />
      </Card>
      <Suspense fallback={<SkeletonBlock className="mt-6 h-64" />}>
        <Codes />
      </Suspense>
    </>
  );
}
