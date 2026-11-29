import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb, schema } from "@/db";

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hora

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Crea un link de un solo uso. Devuelve el token en claro (solo va en el correo; en la base queda el hash). */
export async function createResetToken(userId: string, now = new Date()) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  await db.insert(schema.passwordResets).values({ userId, tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + RESET_TTL_MS) });
  return token;
}

/** Busca un token vigente y sin usar. */
export async function findValidReset(token: string, now = new Date()) {
  if (!/^[\w-]{20,100}$/.test(token)) return null;
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.passwordResets)
    .where(and(eq(schema.passwordResets.tokenHash, hashToken(token)), isNull(schema.passwordResets.usedAt), gt(schema.passwordResets.expiresAt, now)))
    .limit(1);
  return row ?? null;
}

/**
 * Cambia la contraseña con el token: lo marca como usado (una sola vez, aunque se envíe dos veces),
 * cierra las demás sesiones (sessionVersion + 1) e invalida los otros links pendientes de ese usuario.
 */
export async function consumeReset(token: string, passwordHash: string, now = new Date()): Promise<boolean> {
  const row = await findValidReset(token, now);
  if (!row) return false;
  const db = await getDb();
  return db.transaction(async (tx) => {
    const claimed = await tx
      .update(schema.passwordResets)
      .set({ usedAt: now })
      .where(and(eq(schema.passwordResets.id, row.id), isNull(schema.passwordResets.usedAt)))
      .returning({ id: schema.passwordResets.id });
    if (!claimed.length) return false;
    const [user] = await tx.select({ sessionVersion: schema.users.sessionVersion }).from(schema.users).where(eq(schema.users.id, row.userId));
    await tx
      .update(schema.users)
      .set({ passwordHash, mustChangePassword: false, sessionVersion: (user?.sessionVersion ?? 1) + 1 })
      .where(eq(schema.users.id, row.userId));
    await tx.update(schema.passwordResets).set({ usedAt: now }).where(and(eq(schema.passwordResets.userId, row.userId), isNull(schema.passwordResets.usedAt)));
    return true;
  });
}
