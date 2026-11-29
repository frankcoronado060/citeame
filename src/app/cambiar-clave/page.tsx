import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { getMessages } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { NewPasswordForm } from "./new-password-form";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.auth.changePassword.metaTitle, robots: { index: false, follow: false } };
}

async function Gate() {
  const current = await getCurrentUser();
  if (!current) redirect("/salir");
  if (!current.user.mustChangePassword) redirect("/panel");
  return <NewPasswordForm />;
}

export default async function CambiarClavePage() {
  const { m } = await getMessages();
  const t = m.auth.changePassword;
  return (
    <AuthShell title={t.title} subtitle={t.subtitle} footer={t.footer}>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-lg bg-surface" />}>
        <Gate />
      </Suspense>
    </AuthShell>
  );
}
