import { readFile } from "node:fs/promises";
import { getMessages } from "@/i18n/server";
import { getCurrentAdmin } from "@/lib/admin-auth";
import { backupPath } from "@/lib/backup";
import { exportDatabaseGzip } from "@/lib/backup-json";

/** Descarga un respaldo. Solo administradores. */
export async function GET(req: Request) {
  const admin = await getCurrentAdmin();
  const t = (await getMessages()).m.admin.backups;
  if (!admin) return new Response(t.unauthorized, { status: 401 });
  // Copia completa al momento (sirve con Supabase y en local).
  if (new URL(req.url).searchParams.get("formato") === "completo") {
    const data = await exportDatabaseGzip();
    const fileName = `citeame-completo-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.json.gz`;
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": "application/gzip", "Content-Disposition": `attachment; filename="${fileName}"`, "Cache-Control": "no-store" },
    });
  }
  const name = new URL(req.url).searchParams.get("archivo") ?? "";
  const file = backupPath(name);
  if (!file) return new Response(t.invalidFile, { status: 400 });
  try {
    const data = await readFile(file);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/gzip",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response(t.notFound, { status: 404 });
  }
}
