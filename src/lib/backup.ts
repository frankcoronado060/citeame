import "server-only";
import { mkdir, readdir, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { BACKUP_DIR, localClient } from "@/db";

/**
 * Respaldos de la base de datos local (PGlite). Cada respaldo es una copia completa comprimida.
 * En producción con Supabase, los respaldos los hace Supabase (ver README).
 */

const KEEP = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export type BackupFile = { name: string; size: number; createdAt: Date };

function stamp(d = new Date()) {
  return d.toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

export async function writeBackup(client: PGlite, reason: "diario" | "manual" | "antes-de-actualizar") {
  await mkdir(BACKUP_DIR, { recursive: true });
  const dump = await client.dumpDataDir("gzip");
  const name = `citeame-${stamp()}-${reason}.tar.gz`;
  await writeFile(path.join(BACKUP_DIR, name), Buffer.from(await dump.arrayBuffer()));
  await prune();
  return name;
}

export async function listBackups(): Promise<BackupFile[]> {
  await mkdir(BACKUP_DIR, { recursive: true });
  const names = (await readdir(BACKUP_DIR)).filter((n) => /^citeame-.*\.tar\.gz$/.test(n));
  const files = await Promise.all(
    names.map(async (name) => {
      const s = await stat(path.join(BACKUP_DIR, name));
      return { name, size: s.size, createdAt: s.mtime };
    }),
  );
  return files.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

async function prune() {
  const files = await listBackups();
  for (const f of files.slice(KEEP)) await unlink(path.join(BACKUP_DIR, f.name)).catch(() => {});
}

export async function createManualBackup() {
  const client = localClient();
  if (!client) return null;
  return writeBackup(client, "manual");
}

/** Hace el respaldo diario si el último tiene más de 24 horas. */
export async function ensureDailyBackup() {
  const client = localClient();
  if (!client) return;
  const [latest] = await listBackups();
  if (latest && Date.now() - latest.createdAt.getTime() < DAY_MS) return;
  await writeBackup(client, "diario");
}

/** Ruta segura de un respaldo (evita que un nombre manipulado salga de la carpeta). */
export function backupPath(name: string) {
  if (!/^citeame-[\w-]+\.tar\.gz$/.test(name)) return null;
  return path.join(BACKUP_DIR, name);
}
