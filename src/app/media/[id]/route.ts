import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

/** Sirve una foto de la galería. Los ids son aleatorios; la imagen nunca cambia, así que se guarda en caché. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("No encontrado", { status: 404 });
  const db = await getDb();
  const [file] = await db
    .select({ mime: schema.mediaFiles.mime, data: schema.mediaFiles.data })
    .from(schema.mediaFiles)
    .where(eq(schema.mediaFiles.id, id))
    .limit(1);
  if (!file) return new Response("No encontrado", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
