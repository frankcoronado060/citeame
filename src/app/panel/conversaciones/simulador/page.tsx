import Link from "next/link";
import { Suspense } from "react";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { assistantConfigured, assistantModel } from "@/lib/assistant/engine";
import { getMessages } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { Simulator } from "./simulator";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.panel.simulator.title };
}

async function SimulatorLoader() {
  const { clinic } = await requireUser();
  const { m } = await getMessages();
  const t = m.panel.simulator;
  const db = await getDb();
  const contacts = await db
    .select({ name: schema.clinicContacts.name, phone: schema.clinicContacts.phone })
    .from(schema.clinicContacts)
    .where(eq(schema.clinicContacts.clinicId, clinic.id));
  return (
    <>
      <p className="mb-4 text-sm text-muted">
        {assistantConfigured() ? (
          <>
            {t.model}
            <span className="font-mono">{assistantModel()}</span>.
          </>
        ) : (
          <span className="text-amber-ink">{t.noKey}</span>
        )}{" "}
        {t.adjustBefore}
        <Link href="/panel/ajustes#asistente" className="text-brand-600 underline">
          {t.adjustLink}
        </Link>
        {t.adjustAfter}
      </p>
      <Simulator assistantName={clinic.assistantName} staff={contacts} />
    </>
  );
}

export default async function SimuladorPage() {
  const { m } = await getMessages();
  return (
    <>
      <PageHeader title={m.panel.simulator.title} description={m.panel.simulator.description} />
      <Suspense fallback={<SkeletonBlock className="h-[70vh]" />}>
        <SimulatorLoader />
      </Suspense>
    </>
  );
}
