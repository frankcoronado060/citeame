// Guarda en tu computador una copia completa de la base de internet (Supabase).
// Uso (desde la carpeta citeame):  npm run respaldo:produccion
// Queda en .data/respaldos-produccion/citeame-produccion-<fecha>.json.gz. Guárdala también fuera
// del computador (Google Drive, disco externo). Lee DATABASE_URL_PRODUCCION de .env.local.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import postgres from "postgres";

const TABLE_ORDER = [
  "clinics", "users", "admins", "services", "working_hours", "faqs", "patients", "clinic_contacts", "appointments",
  "time_off", "slot_holds", "waitlist", "conversations", "messages", "login_attempts", "access_codes", "access_events",
  "assistant_events", "media_files", "procedures", "gallery_items", "payments", "push_subscriptions", "password_resets", "rate_events",
];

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
  const tablas = {};
  let total = 0;
  for (const name of TABLE_ORDER) {
    const rows = await client.unsafe(`select * from "${name}"`);
    tablas[name] = rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Uint8Array ? { $bytes: Buffer.from(v).toString("base64") } : v])));
    total += rows.length;
  }
  const dir = path.join(process.cwd(), ".data", "respaldos-produccion");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `citeame-produccion-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.json.gz`);
  writeFileSync(file, gzipSync(Buffer.from(JSON.stringify({ app: "citeame", formato: 1, creado: new Date().toISOString(), tablas }))));
  console.log(`Respaldo guardado: ${file}`);
  console.log(`${tablas.clinics.length} consultorios, ${total} filas en total.`);
} catch (err) {
  console.error("No se pudo hacer el respaldo:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
