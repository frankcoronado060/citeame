import { Suspense } from "react";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, Card, CardHeader } from "@/components/ui";
import { getDb, schema } from "@/db";
import { getMessages } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin-auth";
import { formatShortDate, localDateStr } from "@/lib/time";
import { appUrl } from "@/lib/tokens";
import { ChangePasswordForm, TotpSection } from "./security-forms";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.admin.meta.security };
}

async function Security() {
  const admin = await requireAdmin();
  const { m, locale } = await getMessages();
  const t = m.admin.security;
  const db = await getDb();
  const admins = await db
    .select({ id: schema.admins.id, name: schema.admins.name, email: schema.admins.email, totpEnabled: schema.admins.totpEnabled, createdAt: schema.admins.createdAt })
    .from(schema.admins);
  const recoveryLeft = (JSON.parse(admin.recoveryCodes || "[]") as string[]).length;
  const setupLink = process.env.ADMIN_SETUP_TOKEN ? `${appUrl()}/admin/configurar?token=${process.env.ADMIN_SETUP_TOKEN}` : null;

  return (
    <div className="space-y-6">
      {!admin.totpEnabled && (
        <Card className="border-amber-ink/30 bg-amber-soft px-5 py-4 text-sm text-amber-ink">
          <p className="font-semibold">{t.enableTitle}</p>
          <p className="mt-1">{t.enableBody}</p>
        </Card>
      )}

      <Card>
        <CardHeader title={t.totpTitle} description={t.totpDesc} />
        <div className="px-5 py-4">
          <TotpSection enabled={admin.totpEnabled} recoveryLeft={recoveryLeft} />
        </div>
      </Card>

      <Card>
        <CardHeader title={t.adminsTitle} description={t.adminsDesc} />
        <ul className="divide-y divide-line text-sm">
          {admins.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3">
              <span>
                <span className="font-medium">{a.name}</span> <span className="text-muted">· {a.email}</span>
                {a.id === admin.id && <span className="ml-1 text-xs text-muted">{t.you}</span>}
              </span>
              <span className="flex items-center gap-2 text-xs text-muted">
                {a.totpEnabled ? <Badge tone="brand">{t.twoStep}</Badge> : <Badge tone="amber">{t.noTwoStep}</Badge>}
                {t.since(formatShortDate(localDateStr(a.createdAt, "America/Bogota"), locale))}
              </span>
            </li>
          ))}
        </ul>
        {setupLink && (
          <div className="border-t border-line px-5 py-3 text-sm">
            <p className="text-muted">{t.setupLink}</p>
            <p className="mt-1 break-all font-mono text-xs">{setupLink}</p>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title={t.passwordTitle} description={t.passwordDesc} />
        <div className="px-5 py-4">
          <ChangePasswordForm />
        </div>
      </Card>
    </div>
  );
}

export default async function SeguridadPage() {
  const { m } = await getMessages();
  return (
    <>
      <PageHeader title={m.admin.security.title} description={m.admin.security.description} />
      <Suspense fallback={<SkeletonBlock className="h-96" />}>
        <Security />
      </Suspense>
    </>
  );
}
