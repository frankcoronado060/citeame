import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ButtonLink, Card, Input, Logo, Select } from "@/components/ui";
import { getMessages } from "@/i18n/server";
import { directoryFacets, searchProfessionals } from "@/lib/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getMessages();
  return {
    title: m.landing.search.metaTitle,
    description: m.landing.search.metaDescription,
    robots: { index: false, follow: false },
  };
}

/** El buscador queda apagado hasta tener suficientes doctores. Se enciende con CITEAME_DIRECTORY=on. */
const DIRECTORY_ON = process.env.CITEAME_DIRECTORY === "on";

function initials(name: string) {
  return name
    .replace(/^(dra?\.?|doctora?)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

async function Results({ searchParams }: { searchParams: PageProps<"/buscar">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const especialidad = typeof sp.especialidad === "string" ? sp.especialidad.slice(0, 80) : "";
  const ciudad = typeof sp.ciudad === "string" ? sp.ciudad.slice(0, 80) : "";
  const [results, facets] = await Promise.all([searchProfessionals(q, especialidad, ciudad), directoryFacets()]);
  const { m } = await getMessages();
  const t = m.landing.search;

  return (
    <>
      <form className="grid gap-3 rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-card)] sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_auto]" role="search">
        <Input name="q" defaultValue={q} placeholder={t.queryPlaceholder} aria-label={t.queryLabel} className="h-11 sm:col-span-2 lg:col-span-1" />
        <Select name="especialidad" defaultValue={especialidad} aria-label={t.specialtyLabel} className="h-11">
          <option value="">{t.allSpecialties}</option>
          {facets.specialties.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <Select name="ciudad" defaultValue={ciudad} aria-label={t.cityLabel} className="h-11">
          <option value="">{t.allCities}</option>
          {facets.cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <button className="h-11 rounded-lg sm:col-span-2 lg:col-span-1 bg-brand-600 px-6 text-sm font-medium text-white hover:bg-brand-700">{t.submit}</button>
      </form>

      <p className="mt-6 text-sm text-muted">
        {results.length === 0
          ? t.noResults
          : t.resultCount(results.length, Boolean(q || especialidad || ciudad))}
      </p>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {results.map((r) => (
          <Link key={r.slug} href={`/${r.slug}`} className="group">
            <Card className="flex h-full gap-4 p-5 transition-colors group-hover:border-brand-500">
              {r.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.photoUrl} alt={r.doctorName} className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
              ) : (
                <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-brand-50 font-display text-2xl text-brand-700">{initials(r.doctorName)}</div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-brand-600">
                  {r.specialty}
                  {r.city && <span className="text-muted"> · {r.city}</span>}
                </p>
                <h2 className="font-display text-xl leading-tight">{r.doctorName}</h2>
                {r.headline && <p className="mt-1 line-clamp-2 text-sm text-muted">{r.headline}</p>}
                {r.procedures && <p className="mt-1 line-clamp-1 text-xs text-muted">{r.procedures}</p>}
                <span className="mt-2 inline-block text-sm font-medium text-brand-600 group-hover:underline">{t.viewProfile}</span>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}

export default async function BuscarPage(props: PageProps<"/buscar">) {
  if (!DIRECTORY_ON) notFound();
  const { m } = await getMessages();
  const t = m.landing.search;
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Link href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ButtonLink href="/registro" size="sm" variant="secondary">
            {t.joinCta}
          </ButtonLink>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 pb-20 pt-4">
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">{t.title}</h1>
        <p className="mt-2 mb-6 text-muted">{t.subtitle}</p>
        <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-surface" />}>
          <Results searchParams={props.searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
