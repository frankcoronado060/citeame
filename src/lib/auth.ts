import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isClinicActive } from "./access";
import { readSession } from "./session";

/**
 * Usuario y consultorio de la sesión actual. Se valida contra la base de datos en cada
 * petición (el proxy solo hace una revisión optimista de la cookie).
 */
export const getCurrentUser = cache(async () => {
  const session = await readSession();
  if (!session) return null;
  const db = await getDb();
  const rows = await db
    .select({ user: schema.users, clinic: schema.clinics })
    .from(schema.users)
    .innerJoin(schema.clinics, eq(schema.users.clinicId, schema.clinics.id))
    .where(eq(schema.users.id, session.userId))
    .limit(1);
  const row = rows[0];
  // Si cambió la contraseña (sessionVersion), las sesiones viejas dejan de servir.
  if (!row || row.clinic.id !== session.clinicId || row.user.sessionVersion !== session.sv) return null;
  return row;
});

/** Sesión iniciada, aunque la cuenta no esté activa. Solo para la pantalla de activación. */
export async function requireAccount() {
  const current = await getCurrentUser();
  // /salir borra la cookie inválida; ir directo a /ingresar haría un ciclo con el proxy.
  if (!current) redirect("/salir");
  // Con contraseña temporal, primero tiene que elegir la suya.
  if (current.user.mustChangePassword) redirect("/cambiar-clave");
  return current;
}

/**
 * Sesión iniciada Y cuenta activa (pagada). Lo usan todas las pantallas y acciones del panel:
 * sin activación del administrador, el doctor no puede usar nada.
 */
export async function requireUser() {
  const current = await requireAccount();
  if (!isClinicActive(current.clinic)) redirect("/activar");
  return current;
}
