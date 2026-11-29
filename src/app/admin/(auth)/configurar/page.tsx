import { Suspense } from "react";
import { getMessages } from "@/i18n/server";
import { AdminSetupForm } from "../login-form";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.admin.meta.setup, robots: { index: false, follow: false } };
}

async function Setup({ searchParams }: { searchParams: PageProps<"/admin/configurar">["searchParams"] }) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const valid = !!process.env.ADMIN_SETUP_TOKEN && token === process.env.ADMIN_SETUP_TOKEN;
  if (!valid) {
    const { m } = await getMessages();
    return <p className="text-sm text-muted">{m.admin.setup.invalidLink}</p>;
  }
  return <AdminSetupForm token={token} />;
}

export default async function ConfigurarPage(props: PageProps<"/admin/configurar">) {
  const { m } = await getMessages();
  return (
    <>
      <h1 className="font-display text-2xl">{m.admin.setup.title}</h1>
      <p className="mb-6 mt-1 text-sm text-muted">{m.admin.setup.subtitle}</p>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-lg bg-canvas" />}>
        <Setup searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
