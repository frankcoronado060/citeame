import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { getMessages } from "@/i18n/server";
import { RequestResetForm } from "./recover-forms";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.email.request.metaTitle, robots: { index: false } };
}

export default async function RecuperarPage() {
  const { m } = await getMessages();
  const t = m.email.request;
  return (
    <AuthShell
      title={t.title}
      subtitle={t.subtitle}
      footer={
        <Link href="/ingresar" className="font-medium text-brand-600 hover:underline">
          {t.backToLogin}
        </Link>
      }
    >
      <RequestResetForm />
    </AuthShell>
  );
}
