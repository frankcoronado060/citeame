// Crea o actualiza las tablas en la base de datos de internet (Supabase).
// Uso (desde la carpeta citeame):  npm run db:produccion
// Lee DATABASE_URL_PRODUCCION de .env.local. No borra datos: solo aplica las migraciones que falten.
import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

function readEnv(name) {
  if (process.env[name]) return process.env[name];
  const line = readFileSync(".env.local", "utf8").split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
  return line ? line.slice(name.length + 1).trim() : "";
}

const url = readEnv("DATABASE_URL_PRODUCCION");
if (!url) {
  console.error("Falta DATABASE_URL_PRODUCCION en .env.local");
  process.exit(1);
}

const client = postgres(url, { prepare: false, max: 1, connect_timeout: 20 });
try {
  await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), "drizzle") });
  const [{ n }] = await client`select count(*)::int as n from information_schema.tables where table_schema = 'public'`;
  console.log(`Listo: la base de internet tiene ${n} tablas y está al día.`);
} catch (err) {
  console.error("No se pudieron aplicar las migraciones:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
