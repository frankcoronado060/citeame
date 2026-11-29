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

/**
 * Antes de crear la regla que impide citas cruzadas (migraciones 0015 y 0019), revisa que no existan
 * ya citas activas cruzadas; si existen, la migración fallaría. Solo lee: lista ids y horas, sin nombres.
 */
async function overlappingAppointments() {
  const [{ hasTable }] = await client`select to_regclass('public.appointments') is not null as "hasTable"`;
  if (!hasTable) return [];
  const [{ hasRule }] = await client`
    select exists (select 1 from pg_constraint where conname = 'appointments_sin_choques'
      and pg_get_constraintdef(oid) like '%sobrecupo%') as "hasRule"`;
  if (hasRule) return []; // la regla final ya existe: la base no puede tener choques
  const [{ hasCol }] = await client`
    select exists (select 1 from information_schema.columns
      where table_name = 'appointments' and column_name = 'sobrecupo') as "hasCol"`;
  const notOverbooked = hasCol ? client`and not a.sobrecupo and not b.sobrecupo` : client``;
  return client`
    select a.clinic_id, a.id as cita_1, b.id as cita_2, a.starts_at as inicio_1, b.starts_at as inicio_2
    from appointments a
    join appointments b on a.clinic_id = b.clinic_id and a.id < b.id
      and a.starts_at < b.ends_at and b.starts_at < a.ends_at
    where a.status in ('pendiente', 'confirmada') and b.status in ('pendiente', 'confirmada') ${notOverbooked}
    order by a.starts_at
    limit 50`;
}

try {
  const clashes = await overlappingAppointments();
  if (clashes.length) {
    console.error(`Se detuvo: hay ${clashes.length}${clashes.length === 50 ? "+" : ""} pares de citas activas cruzadas en el mismo consultorio.`);
    console.error("La regla contra citas dobles no se puede crear mientras existan. Cancela o mueve una de cada par y vuelve a correr esto:");
    console.table(clashes);
    process.exitCode = 1;
  } else {
    await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), "drizzle") });
    const [{ n }] = await client`select count(*)::int as n from information_schema.tables where table_schema = 'public'`;
    console.log(`Listo: la base de internet tiene ${n} tablas y está al día.`);
  }
} catch (err) {
  console.error("No se pudieron aplicar las migraciones:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
