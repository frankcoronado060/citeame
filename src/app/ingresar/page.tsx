import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { getMessages } from "@/i18n/server";
import { LoginForm } from "./login-form";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.auth.login.metaTitle };
}

/** "Listo, tu contraseña quedó cambiada" al volver de /recuperar. */
async function PasswordChanged({ searchParams, text }: { searchParams: PageProps<"/ingresar">["searchParams"]; text: string }) {
  if ((await searchParams).clave !== "nueva") return null;
  return <p className="mb-5 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">✓ {text}</p>;
}

export default async function IngresarPage({ searchParams }: PageProps<"/ingresar">) {
  const { m } = await getMessages();
  const t = m.auth.login;
  return (
    <AuthShell
      title={t.title}
      subtitle={t.subtitle}
      footer={
        <div className="space-y-2">
          <p>
            {t.firstTime}{" "}
            <Link href="/registro" className="font-medium text-brand-600 hover:underline">
              {t.createClinic}
            </Link>
          </p>
          <p>
            <Link href="/recuperar" className="hover:text-ink hover:underline">
              {m.email.forgotLink}
            </Link>
          </p>
        </div>
      }
    >
      <Suspense fallback={null}>
        <PasswordChanged searchParams={searchParams} text={m.email.reset.done} />
      </Suspense>
      <LoginForm />
    </AuthShell>
  );
}
