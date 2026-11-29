// Restaura un respaldo de Citéame (modo local, PGlite).
// Uso, CON EL SERVIDOR APAGADO:  node scripts/restaurar-respaldo.mjs .data/respaldos/citeame-....tar.gz
// La base actual no se borra: se mueve a .data/pglite-antes-de-restaurar-<fecha> por si acaso.
import { readFile, rename, access, mkdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";

const file = process.argv[2];
if (!file) {
  console.error("Indica el archivo del respaldo. Ej.: node scripts/restaurar-respaldo.mjs .data/respaldos/citeame-2026-11-28T10-00-00-manual.tar.gz");
  process.exit(1);
}

const dataDir = path.join(process.cwd(), ".data", "pglite");
const blob = new Blob([await readFile(file)]);

try {
  await access(dataDir);
  const moved = `${dataDir}-antes-de-restaurar-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}`;
  await rename(dataDir, moved);
  console.log(`La base actual se guardó en ${moved}`);
} catch {
  // No había base actual.
}

await mkdir(path.dirname(dataDir), { recursive: true });
const db = new PGlite(dataDir, { loadDataDir: blob, extensions: { btree_gist } });
const { rows } = await db.query("select count(*)::int as n from clinics");
console.log(`Respaldo restaurado: ${rows[0].n} consultorios. Ya puedes encender el servidor.`);
await db.close();
