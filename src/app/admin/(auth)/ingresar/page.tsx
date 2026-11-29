import { getMessages } from "@/i18n/server";
import { AdminLoginForm } from "../login-form";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.admin.meta.login, robots: { index: false, follow: false } };
}

export default async function AdminIngresarPage() {
  const { m } = await getMessages();
  return (
    <>
      <h1 className="font-display text-2xl">{m.admin.login.title}</h1>
      <p className="mb-6 mt-1 text-sm text-muted">{m.admin.login.subtitle}</p>
      <AdminLoginForm />
    </>
  );
}
