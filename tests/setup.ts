import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll } from "vitest";
import * as schema from "@/db/schema";

/**
 * Cada archivo de pruebas usa una base Postgres en memoria (PGlite) con todas las migraciones.
 * Se inyecta donde getDb() la busca, así el código real corre sin tocar .data/.
 */
beforeAll(async () => {
  process.env.SESSION_SECRET ??= "secreto-de-pruebas-que-no-se-usa-en-produccion";
  const client = new PGlite({ extensions: { btree_gist } });
  await client.waitReady;
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "drizzle") });
  const g = globalThis as unknown as { __citeameDb?: Promise<unknown>; __citeamePglite?: PGlite };
  g.__citeameDb = Promise.resolve(db);
  g.__citeamePglite = client;
});
