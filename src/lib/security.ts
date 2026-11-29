import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

/* ───────────── Bloqueo por intentos fallidos ───────────── */

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

/** Devuelve los minutos que faltan si la llave está bloqueada; null si puede intentar. */
export async function lockedMinutes(key: string, now = new Date()) {
  const db = await getDb();
  const [row] = await db.select().from(schema.loginAttempts).where(eq(schema.loginAttempts.key, key)).limit(1);
  if (!row?.lockedUntil || row.lockedUntil <= now) return null;
  return Math.ceil((row.lockedUntil.getTime() - now.getTime()) / 60_000);
}

export async function recordFailure(key: string, now = new Date()) {
  const db = await getDb();
  const [row] = await db.select().from(schema.loginAttempts).where(eq(schema.loginAttempts.key, key)).limit(1);
  // Si el bloqueo anterior ya pasó, se empieza de cero.
  const base = row && (!row.lockedUntil || row.lockedUntil > now) ? row.failures : 0;
  const failures = base + 1;
  const lockedUntil = failures >= MAX_FAILURES ? new Date(now.getTime() + LOCK_MINUTES * 60_000) : null;
  if (row) {
    await db.update(schema.loginAttempts).set({ failures, lockedUntil, updatedAt: now }).where(eq(schema.loginAttempts.key, key));
  } else {
    await db.insert(schema.loginAttempts).values({ key, failures, lockedUntil, updatedAt: now });
  }
}

export async function clearFailures(key: string) {
  const db = await getDb();
  await db.delete(schema.loginAttempts).where(eq(schema.loginAttempts.key, key));
}

export function lockedMessage(minutes: number) {
  return `Demasiados intentos. Por seguridad, espera ${minutes} ${minutes === 1 ? "minuto" : "minutos"} e intenta de nuevo.`;
}

/* ───────────── Verificación en dos pasos (TOTP, RFC 6238) ───────────── */

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(buf: Buffer) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(str: string) {
  const clean = str.replace(/=+$/, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function newTotpSecret() {
  return base32Encode(randomBytes(20));
}

function totpAt(secret: string, counter: number) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", base32Decode(secret)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 15;
  const code = ((hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
  return code;
}

/** Acepta el código actual y uno de 30 s antes o después (relojes un poco desfasados). */
export function verifyTotp(secret: string, code: string, now = Date.now()) {
  const clean = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean)) return false;
  const counter = Math.floor(now / 30_000);
  for (const delta of [-1, 0, 1]) {
    const expected = totpAt(secret, counter + delta);
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(clean))) return true;
  }
  return false;
}

export function totpUri(secret: string, account: string) {
  const issuer = "Citéame Admin";
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

/* ───────────── Códigos de recuperación ───────────── */

/** Genera 10 códigos de un solo uso. Devuelve los códigos en claro (se muestran una vez) y sus hashes. */
export async function newRecoveryCodes() {
  const codes = Array.from({ length: 10 }, () => {
    const raw = randomBytes(5).toString("hex").toUpperCase();
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
  const hashes = await Promise.all(codes.map((c) => bcrypt.hash(c, 10)));
  return { codes, hashes };
}

/** Si el código coincide con alguno, devuelve la lista sin él (cada código sirve una vez). */
export async function consumeRecoveryCode(hashesJson: string, code: string): Promise<string[] | null> {
  const hashes = JSON.parse(hashesJson || "[]") as string[];
  const clean = code.trim().toUpperCase();
  for (let i = 0; i < hashes.length; i++) {
    if (await bcrypt.compare(clean, hashes[i])) return hashes.filter((_, j) => j !== i);
  }
  return null;
}
