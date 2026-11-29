import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { getMessages } from "@/i18n/server";
import { findValidReset } from "@/lib/password-reset";
import { ResetPasswordForm } from "../recover-forms";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.email.reset.metaTitle, robots: { index: false } };
}

export default async function NuevaClavePage({ params }: PageProps<"/recuperar/[token]">) {
  const { token } = await params;
  const { m } = await getMessages();
  const t = m.email.reset;
  const valid = await findValidReset(token);
  return (
    <AuthShell
      title={t.title}
      subtitle={valid ? t.subtitle : ""}
      footer={
        <Link href="/ingresar" className="font-medium text-brand-600 hover:underline">
          {m.email.request.backToLogin}
        </Link>
      }
    >
      {valid ? (
        <ResetPasswordForm token={token} />
      ) : (
        <div className="space-y-4">
          <p className="rounded-lg bg-red-soft px-3 py-2 text-sm text-red-ink">{t.invalid}</p>
          <Link href="/recuperar" className="inline-block font-medium text-brand-600 hover:underline">
            {t.requestAgain}
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
