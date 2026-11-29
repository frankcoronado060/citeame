import { Suspense } from "react";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, Card, CardHeader, EmptyState, Input } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getMessages } from "@/i18n/server";
import { prettyPhone } from "@/lib/format";
import { listPatients } from "@/lib/queries";
import { formatShortDate, localDateStr } from "@/lib/time";
import { NewPatientForm } from "./new-patient-form";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.panel.patients.title };
}

async function Patients({ searchParams }: { searchParams: PageProps<"/panel/pacientes">["searchParams"] }) {
  const { clinic } = await requireUser();
  const { m, locale } = await getMessages();
  const t = m.panel.patients;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const now = new Date();
  const rows = await listPatients(clinic.id, q, now);
  const tz = clinic.timezone;

  return (
    <>
      <PageHeader title={t.title} description={t.count(rows.length, q)} />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card className="overflow-hidden">
          <form className="border-b border-line px-5 py-3" role="search">
            <Input name="q" defaultValue={q} placeholder={t.searchPlaceholder} aria-label={t.searchLabel} />
          </form>
          {rows.length === 0 ? (
            <EmptyState title={q ? t.notFoundTitle : t.emptyTitle}>
              {q ? t.notFoundBody : t.emptyBody}
            </EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-canvas/60 text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">{t.colPatient}</th>
                    <th className="px-3 py-2.5 font-medium">{t.colReferral}</th>
                    <th className="px-3 py-2.5 text-right font-medium">{t.colAppointments}</th>
                    <th className="px-3 py-2.5 font-medium">{t.colLast}</th>
                    <th className="px-5 py-2.5 font-medium">{t.colNext}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((p) => (
                    <tr key={p.id} className="hover:bg-canvas/40">
                      <td className="px-5 py-3">
                        <p className="font-medium">
                          {p.name}
                          {p.dataConsentAt ? (
                            <span className="ml-2 align-middle text-xs font-normal text-brand-700" title={t.consentedTitle(formatShortDate(localDateStr(p.dataConsentAt, tz), locale))}>
                              {t.consented}
                            </span>
                          ) : (
                            <span className="ml-2 align-middle text-xs font-normal text-amber-ink" title={t.noConsentTitle}>
                              {t.noConsent}
                            </span>
                          )}
                        </p>
                        {!p.dataConsentAt && (
                          <button
                            type="button"
                            disabled
                            title={t.requestConsentTitle}
                            className="mt-1 rounded-md border border-line-strong px-2 py-0.5 text-xs text-muted disabled:cursor-not-allowed"
                          >
                            {t.requestConsent}
                          </button>
                        )}
                        <a href={`https://wa.me/${p.phone}`} target="_blank" rel="noreferrer" className="text-muted hover:text-brand-600 hover:underline">
                          {prettyPhone(p.phone)}
                        </a>
                      </td>
                      <td className="px-3 py-3">
                        <Badge>{m.common.referral[p.referral]}</Badge>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {p.total}
                        {p.noShows > 0 && <span className="ml-1.5 text-xs text-red-ink">{t.noShows(p.noShows)}</span>}
                      </td>
                      <td className="px-3 py-3 text-muted">{p.last ? formatShortDate(localDateStr(p.last, tz), locale) : "—"}</td>
                      <td className="px-5 py-3">{p.next ? <span className="font-medium text-brand-700">{formatShortDate(localDateStr(p.next, tz), locale)}</span> : <span className="text-muted">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="h-fit">
          <CardHeader title={t.addTitle} />
          <NewPatientForm />
          <p className="border-t border-line px-5 py-3 text-xs text-muted">
            {t.privacyNote}
          </p>
        </Card>
      </div>
    </>
  );
}

export default function PacientesPage(props: PageProps<"/panel/pacientes">) {
  return (
    <Suspense fallback={<SkeletonBlock className="h-96" />}>
      <Patients searchParams={props.searchParams} />
    </Suspense>
  );
}
