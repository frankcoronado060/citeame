import "server-only";
import { eq } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb, schema } from "@/db";

/** Sesión de administrador de Citéame. Cookie y audiencia distintas a las de los doctores. */
export const ADMIN_COOKIE = "citeame_admin";
const AUDIENCE = "citeame-admin";
const MAX_AGE_HOURS = 12;

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("Falta SESSION_SECRET");
  return new TextEncoder().encode(secret);
}

export async function createAdminSession(adminId: string, sessionVersion: number) {
  const token = await new SignJWT({ adminId, sv: sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_HOURS}h`)
    .sign(key());
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    expires: new Date(Date.now() + MAX_AGE_HOURS * 3600_000),
  });
}

export async function deleteAdminSession() {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: "/admin" });
}

export async function verifyAdminToken(token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"], audience: AUDIENCE });
    if (typeof payload.adminId !== "string") return null;
    return { adminId: payload.adminId, sv: typeof payload.sv === "number" ? payload.sv : 0 };
  } catch {
    return null;
  }
}

export const getCurrentAdmin = cache(async () => {
  const session = await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!session) return null;
  const db = await getDb();
  const [admin] = await db.select().from(schema.admins).where(eq(schema.admins.id, session.adminId)).limit(1);
  // Si cambió la contraseña, las sesiones viejas dejan de servir.
  if (!admin || admin.sessionVersion !== session.sv) return null;
  return admin;
});

export async function requireAdmin() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/ingresar");
  return admin;
}
