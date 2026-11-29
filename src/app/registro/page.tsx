import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { getMessages } from "@/i18n/server";
import { SignupForm } from "./signup-form";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.auth.signup.metaTitle };
}

export default async function RegistroPage() {
  const { m } = await getMessages();
  const t = m.auth.signup;
  return (
    <AuthShell
      title={t.title}
      subtitle={t.subtitle}
      footer={
        <>
          {t.haveAccount}{" "}
          <Link href="/ingresar" className="font-medium text-brand-600 hover:underline">
            {t.loginHere}
          </Link>
        </>
      }
    >
      <SignupForm />
    </AuthShell>
  );
}
