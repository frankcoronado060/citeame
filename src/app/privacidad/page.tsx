import type { Metadata } from "next";
import { LegalShell } from "@/components/legal-shell";
import { getMessages } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getMessages();
  return { title: m.legal.privacy.metaTitle };
}

const CONTACT = process.env.CITEAME_CONTACT_EMAIL || "privacidad@citeame.co";

export default async function PrivacidadPage() {
  const { m } = await getMessages();
  const t = m.legal.privacy;
  return (
    <LegalShell title={t.title} updated={m.legal.updated}>
      <p>{t.intro}</p>

      <h2>{t.s1Title}</h2>
      <ul>
        <li>
          <strong>{t.s1PatientsLabel}</strong>
          {t.s1PatientsBefore}
          <em>{t.s1PatientsRole}</em>
          {t.s1PatientsAfter}
        </li>
        <li>
          <strong>{t.s1ProsLabel}</strong>
          {t.s1ProsText}
        </li>
      </ul>

      <h2>{t.s2Title}</h2>
      <ul>
        {t.s2Items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p>
        {t.s2NoteBefore}
        <strong>{t.s2NoteStrong}</strong>
        {t.s2NoteAfter}
      </p>

      <h2>{t.s3Title}</h2>
      <ul>
        {t.s3Items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p>{t.s3Note}</p>

      <h2>{t.s4Title}</h2>
      <p>{t.s4Text}</p>

      <h2>{t.s5Title}</h2>
      <p>{t.s5Intro}</p>
      <ul>
        {t.s5Items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p>{t.s5Note}</p>

      <h2>{t.s6Title}</h2>
      <p>{t.s6Intro}</p>
      <ul>
        <li>
          <strong>{t.s6PatientsLabel}</strong>
          {t.s6PatientsText}
        </li>
        <li>
          <strong>{t.s6OthersLabel}</strong>
          {t.s6OthersText}
          <a href={`mailto:${CONTACT}`} className="text-brand-600 underline">{CONTACT}</a>.
        </li>
      </ul>
      <p>{t.s6Deadlines}</p>

      <h2>{t.s7Title}</h2>
      <p>{t.s7Text}</p>

      <h2>{t.s8Title}</h2>
      <p>{t.s8Text}</p>
    </LegalShell>
  );
}
