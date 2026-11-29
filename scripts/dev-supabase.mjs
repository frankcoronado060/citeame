// Enciende la app en tu computador pero conectada a la base de internet (Supabase), para probarla
// antes de publicar. Ojo: lo que hagas aquí queda guardado en la base real.
// Uso: node scripts/dev-supabase.mjs   (puerto 3200)
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

const line = readFileSync(".env.local", "utf8").split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL_PRODUCCION="));
if (!line) {
  console.error("Falta DATABASE_URL_PRODUCCION en .env.local");
  process.exit(1);
}
const child = spawn("npx", ["next", "dev", "-p", "3200"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DATABASE_URL: line.slice("DATABASE_URL_PRODUCCION=".length).trim(), APP_URL: "http://localhost:3200" },
});
child.on("exit", (code) => process.exit(code ?? 0));
