import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { SubmitButton } from "@/components/form-bits";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Card, CardHeader, EmptyState } from "@/components/ui";
import { INTL_LOCALE } from "@/i18n/config";
import { getMessages } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin-auth";
import { createManualBackup, ensureDailyBackup, listBackups } from "@/lib/backup";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.admin.meta.backups };
}

async function backupNow() {
  "use server";
  await requireAdmin();
  await createManualBackup();
  revalidatePath("/admin/respaldos");
}

function size(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function Backups() {
  await requireAdmin();
  const { m, locale } = await getMessages();
  const t = m.admin.backups;
  const REASON = t.reason;
  if (process.env.DATABASE_URL) {
    return (
      <Card className="p-5 text-sm">
        <p className="font-medium">{t.supabaseTitle}</p>
        <p className="mt-1 text-muted">{t.supabaseBody}</p>
        <a
          href="/admin/respaldos/descargar?formato=completo"
          download
          className="mt-4 inline-flex h-9 items-center rounded-lg bg-brand-600 px-4 font-medium text-white hover:bg-brand-700"
        >
          {t.downloadFull}
        </a>
        <p className="mt-2 text-xs text-muted">{t.downloadFullHint}</p>
      </Card>
    );
  }
  await ensureDailyBackup().catch(() => {});
  const files = await listBackups();
  const fmt = new Intl.DateTimeFormat(INTL_LOCALE[locale], { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={t.listTitle}
        description={t.listDesc}
        action={
          <form action={backupNow}>
            <SubmitButton size="sm" pendingText={t.backingUp}>
              {t.backupNow}
            </SubmitButton>
          </form>
        }
      />
      {files.length === 0 ? (
        <EmptyState title={t.empty} />
      ) : (
        <ul className="divide-y divide-line text-sm">
          {files.map((f) => {
            const reason = Object.keys(REASON).find((r) => f.name.includes(r)) ?? "manual";
            return (
              <li key={f.name} className="flex items-center justify-between gap-3 px-5 py-3">
                <span>
                  <span className="font-medium">{fmt.format(f.createdAt)}</span>
                  <span className="text-muted"> · {REASON[reason]} · {size(f.size)}</span>
                </span>
                <a href={`/admin/respaldos/descargar?archivo=${encodeURIComponent(f.name)}`} className="text-brand-600 hover:underline" download>
                  {t.download}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export default async function RespaldosPage() {
  const { m } = await getMessages();
  const t = m.admin.backups;
  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      <Suspense fallback={<SkeletonBlock className="h-64" />}>
        <Backups />
      </Suspense>
      <Card className="mt-6 p-5 text-sm text-muted">
        <p className="font-medium text-ink">{t.howTitle}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {t.how.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Card>
    </>
  );
}
