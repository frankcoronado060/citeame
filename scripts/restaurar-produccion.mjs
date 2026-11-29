// Restaura un respaldo completo (.json.gz) en una base Postgres (Supabase).
// Uso (desde la carpeta citeame), con mucho cuidado:
//   node scripts/restaurar-produccion.mjs <archivo.json.gz> --confirmo-borrar-todo
// Pasos: 1) la base debe tener las tablas al día (npm run db:produccion);
//        2) este script BORRA todos los datos actuales de esas tablas y carga los del respaldo,
//           todo en una sola transacción (si algo falla, no cambia nada).
// Destino: DATABASE_URL_RESTAURAR si existe; si no, DATABASE_URL_PRODUCCION de .env.local.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import postgres from "postgres";

const [file, flag] = process.argv.slice(2);
if (!file || flag !== "--confirmo-borrar-todo") {
  console.error("Uso: node scripts/restaurar-produccion.mjs <archivo.json.gz> --confirmo-borrar-todo");
  console.error("Ojo: borra los datos actuales de la base de destino y los reemplaza por los del respaldo.");
  process.exit(1);
}

function readEnv(name) {
  if (process.env[name]) return process.env[name];
  const line = readFileSync(".env.local", "utf8").split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
  return line ? line.slice(name.length + 1).trim() : "";
}

const url = readEnv("DATABASE_URL_RESTAURAR") || readEnv("DATABASE_URL_PRODUCCION");
if (!url) {
  console.error("Falta DATABASE_URL_PRODUCCION (o DATABASE_URL_RESTAURAR) en .env.local");
  process.exit(1);
}

const data = JSON.parse(gunzipSync(readFileSync(file)).toString("utf8"));
if (data.app !== "citeame" || data.formato !== 1) {
  console.error("Este archivo no es un respaldo de Citéame.");
  process.exit(1);
}

const decode = (v) => (v && typeof v === "object" && typeof v.$bytes === "string" ? Buffer.from(v.$bytes, "base64") : v);
const order = Object.keys(data.tablas);
const client = postgres(url, { prepare: false, max: 1, connect_timeout: 20 });
try {
  await client.begin(async (tx) => {
    // El registro de auditoría no se borra (la base lo impide): solo se agregan las filas que falten.
    const wipe = order.filter((t) => t !== "audit_events");
    await tx.unsafe(`truncate ${wipe.map((t) => `"${t}"`).join(", ")} restart identity cascade`);
    for (const name of order) {
      const rows = data.tablas[name].map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, decode(v)])));
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200);
        if (!chunk.length) continue;
        if (name === "audit_events") await tx`insert into ${tx(name)} ${tx(chunk)} on conflict (id) do nothing`;
        else await tx`insert into ${tx(name)} ${tx(chunk)}`;
      }
      console.log(`${name}: ${rows.length}`);
    }
  });
  console.log(`Respaldo del ${data.creado} restaurado.`);
} catch (err) {
  console.error("No se restauró nada (se deshizo todo):", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
