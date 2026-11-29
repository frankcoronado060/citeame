import "server-only";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";

// Los dos drivers exponen la misma API de consultas; se tipa con uno solo para no
// arrastrar una unión de tipos por todo el código.
type Db = PgliteDatabase<typeof schema>;

export const DATA_DIR = path.join(process.cwd(), ".data");
export const BACKUP_DIR = path.join(DATA_DIR, "respaldos");

const globalForDb = globalThis as unknown as {
  __citeameDb?: Promise<Db>;
  __citeamePglite?: PGlite;
  __citeameBackupTimer?: ReturnType<typeof setInterval>;
};

/** ¿La base es la local (PGlite) o una de internet (Supabase)? */
export function isLocalDb() {
  return !process.env.DATABASE_URL;
}

/** Cliente PGlite crudo (solo en modo local), para hacer respaldos. */
export function localClient() {
  return globalForDb.__citeamePglite ?? null;
}

/**
 * Sin DATABASE_URL se usa PGlite (Postgres que corre dentro de Node y guarda en .data/).
 * Con DATABASE_URL (Supabase u otro Postgres) se usa el driver postgres-js.
 * El esquema y las migraciones son los mismos en los dos casos.
 */
async function createDb(): Promise<Db> {
  const migrationsFolder = path.join(process.cwd(), "drizzle");

  if (process.env.DATABASE_URL) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const postgres = (await import("postgres")).default;
    // Supabase "Transaction pooler" (puerto 6543): sin prepared statements y pocas conexiones
    // por instancia, porque en Vercel cada función abre las suyas.
    const client = postgres(process.env.DATABASE_URL, {
      prepare: false,
      max: Number(process.env.DB_POOL_MAX ?? 3),
      // Una consulta a la vez por conexión: el transaction pooler de Supabase se cuelga si se mandan
      // varias juntas por la misma conexión (pipelining). Las consultas en paralelo usan otras conexiones.
      max_pipeline: 1,
      idle_timeout: 20,
      connect_timeout: 15,
    });
    const db = drizzle(client, { schema });
    // Drizzle deja pasar las fechas sin convertir; en consultas escritas a mano (sql`... ${fecha}`)
    // eso falla con postgres-js (con PGlite no). Se convierten a texto ISO, que Postgres entiende.
    const toIso = (v: unknown) => (v instanceof Date ? v.toISOString() : v);
    for (const type of [1184, 1114, 1082]) client.options.serializers[type] = toIso;
    // Las tablas se crean/actualizan a propósito con `npm run db:produccion` antes de publicar,
    // no en cada arranque (varias funciones a la vez podrían pisarse). Se puede forzar con MIGRATE_ON_START=1.
    if (process.env.MIGRATE_ON_START === "1") {
      const { migrate } = await import("drizzle-orm/postgres-js/migrator");
      await migrate(db, { migrationsFolder });
    }
    return db as unknown as Db;
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await mkdir(DATA_DIR, { recursive: true });
  const { btree_gist } = await import("@electric-sql/pglite/contrib/btree_gist");
  const client = new PGlite(path.join(DATA_DIR, "pglite"), { extensions: { btree_gist } });
  await client.waitReady; // el respaldo necesita la base ya abierta
  globalForDb.__citeamePglite = client;

  // Respaldo antes de aplicar migraciones: si una actualización sale mal, nada se pierde.
  // Con límite de tiempo para que nunca bloquee el arranque.
  const { writeBackup } = await import("@/lib/backup");
  await Promise.race([
    writeBackup(client, "antes-de-actualizar"),
    new Promise((_, reject) => setTimeout(() => reject(new Error("respaldo tardó más de 30 s")), 30_000)),
  ]).catch((err) => console.error("No se pudo hacer el respaldo previo:", err));

  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });

  // Respaldo diario automático mientras el servidor esté encendido.
  if (!globalForDb.__citeameBackupTimer) {
    const { ensureDailyBackup } = await import("@/lib/backup");
    globalForDb.__citeameBackupTimer = setInterval(() => void ensureDailyBackup().catch(() => {}), 60 * 60 * 1000);
  }
  return db;
}

/** Devuelve la conexión, creándola una sola vez por proceso (sobrevive al recargado en dev). */
export function getDb(): Promise<Db> {
  if (!globalForDb.__citeameDb) {
    globalForDb.__citeameDb = createDb().catch((err) => {
      globalForDb.__citeameDb = undefined;
      throw err;
    });
  }
  return globalForDb.__citeameDb;
}

export { schema };
