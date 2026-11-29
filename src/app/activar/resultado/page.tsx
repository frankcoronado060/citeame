import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink, Card, Logo } from "@/components/ui";
import { getMessages } from "@/i18n/server";
import { requireAccount } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { applyTransaction } from "@/lib/payments";
import { formatShortDate, localDateStr } from "@/lib/time";
import { fetchTransaction, wompiConfig } from "@/lib/wompi";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.auth.result.metaTitle, robots: { index: false } };
}

/**
 * Wompi devuelve al doctor aquí con ?id=<transacción>. No se confía en la URL: se consulta la
 * transacción en Wompi con la llave privada y se aplica (lo mismo que hace el aviso del servidor).
 */
async function Result({ searchParams }: { searchParams: PageProps<"/activar/resultado">["searchParams"] }) {
  const { clinic } = await requireAccount();
  const { m, locale } = await getMessages();
  const t = m.auth.result;
  const sp = await searchParams;
  const id = typeof sp.id === "string" ? sp.id : "";
  const cfg = wompiConfig();
  const tx = cfg && id ? await fetchTransaction(cfg, id) : null;
  const result = tx ? await applyTransaction(tx, { expectClinicId: clinic.id }) : null;

  if (!tx || !result?.ok) {
    return (
      <Box title={t.unconfirmedTitle} tone="neutral">
        <p>{t.unconfirmedBody}</p>
        <Actions tryAgain={t.tryAgain} toPanel={t.toPanel} />
      </Box>
    );
  }

  const status = result.payment.status;
  if (status === "aprobado") {
    const paidUntil = result.paidUntil ?? clinic.paidUntil;
    const suspended = clinic.accessStatus === "suspendida";
    return (
      <Box title={t.approvedTitle} tone="ok">
        <p>
          {t.approvedBody(formatMoney(result.payment.amountCop), m.common.months(result.payment.months))}
          {paidUntil && !suspended && t.activeUntil(formatShortDate(localDateStr(paidUntil, clinic.timezone), locale))}
        </p>
        {suspended ? <p className="mt-2">{t.underReview}</p> : <ButtonLink href="/panel" size="lg" className="mt-6">{t.goToPanel}</ButtonLink>}
      </Box>
    );
  }
  if (status === "pendiente") {
    return (
      <Box title={t.pendingTitle} tone="neutral">
        <p>{t.pendingBody}</p>
        <div className="mt-6 flex gap-3">
          <ButtonLink href={`/activar/resultado?id=${encodeURIComponent(id)}`}>{t.checkAgain}</ButtonLink>
        </div>
      </Box>
    );
  }
  return (
    <Box title={t.declinedTitle} tone="bad">
      <p>{t.declinedBody}</p>
      <Actions tryAgain={t.tryAgain} toPanel={t.toPanel} />
    </Box>
  );
}

function Box({ title, tone, children }: { title: string; tone: "ok" | "bad" | "neutral"; children: React.ReactNode }) {
  const dot = tone === "ok" ? "bg-brand-600" : tone === "bad" ? "bg-red-500" : "bg-amber-500";
  return (
    <Card className="p-8">
      <span className={`inline-block h-3 w-3 rounded-full ${dot}`} />
      <h1 className="mt-3 font-display text-3xl">{title}</h1>
      <div className="mt-3 text-muted">{children}</div>
    </Card>
  );
}

function Actions({ tryAgain, toPanel }: { tryAgain: string; toPanel: string }) {
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      <ButtonLink href="/activar">{tryAgain}</ButtonLink>
      <Link href="/panel" className="inline-flex h-10 items-center px-3 text-sm text-muted hover:text-ink">{toPanel}</Link>
    </div>
  );
}

export default function ResultadoPage(props: PageProps<"/activar/resultado">) {
  return (
    <div className="min-h-screen">
      <header className="mx-auto max-w-xl px-5 py-6">
        <Logo />
      </header>
      <main className="mx-auto max-w-xl px-5 pb-16">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-surface" />}>
          <Result searchParams={props.searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
