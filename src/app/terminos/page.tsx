import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/legal-shell";
import { getMessages } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getMessages();
  return { title: m.legal.terms.metaTitle };
}

const CONTACT = process.env.CITEAME_CONTACT_EMAIL || "privacidad@citeame.co";

export default async function TerminosPage() {
  const { m } = await getMessages();
  const t = m.legal.terms;
  return (
    <LegalShell title={t.title} updated={m.legal.updated}>
      <p>{t.intro}</p>

      <h2>{t.s1Title}</h2>
      <p>
        {t.s1Before}
        <strong>{t.s1Strong}</strong>
        {t.s1After}
      </p>

      <h2>{t.s2Title}</h2>
      <ul>
        {t.s2Items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2>{t.s3Title}</h2>
      <p>{t.s3Text}</p>

      <h2>{t.s4Title}</h2>
      <ul>
        {t.s4Items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2>{t.s5Title}</h2>
      <p>{t.s5Text}</p>

      <h2>{t.s6Title}</h2>
      <p>{t.s6Text}</p>

      <h2>{t.s7Title}</h2>
      <p>
        {t.s7Before}
        <Link href="/privacidad" className="text-brand-600 underline">{t.s7Link}</Link>
        {t.s7After}
      </p>

      <h2>{t.s8Title}</h2>
      <p>
        {t.s8Before}
        <a href={`mailto:${CONTACT}`} className="text-brand-600 underline">{CONTACT}</a>
        {t.s8After}
      </p>
    </LegalShell>
  );
}
