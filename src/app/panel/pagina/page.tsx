import Link from "next/link";
import { Suspense } from "react";
import { CopyLink } from "@/components/copy-link";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, Card, CardHeader } from "@/components/ui";
import { getMessages } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { PageForm } from "./page-form";
import { PageTabs } from "./page-tabs";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.settings.page.title };
}

async function MyPage() {
  const { clinic } = await requireUser();
  const { m } = await getMessages();
  const t = m.settings.page;
  const path = `/${clinic.slug}`;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader title={t.contentTitle} />
        <PageForm page={clinic} />
      </Card>
      <div className="space-y-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">{t.yourLink}</p>
            {clinic.pagePublished ? <Badge tone="brand">{t.published}</Badge> : <Badge>{t.hidden}</Badge>}
          </div>
          <p className="mt-2 break-all font-mono text-sm">citeame.co{path}</p>
          <div className="mt-4 flex gap-2">
            <CopyLink path={path} />
            <Link href={path} target="_blank" className="inline-flex h-8 items-center rounded-lg px-3 text-sm font-medium text-brand-600 hover:bg-brand-50">
              {t.open}
            </Link>
          </div>
        </Card>
        <Card className="p-5 text-sm">
          <p className="font-medium">{t.whereTitle}</p>
          <ul className="mt-2 space-y-1.5 text-muted">
            {t.whereItems.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

export default async function PaginaPage() {
  const { m } = await getMessages();
  const t = m.settings.page;
  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      <PageTabs active="contenido" />
      <Suspense fallback={<SkeletonBlock className="h-[520px]" />}>
        <MyPage />
      </Suspense>
    </>
  );
}
