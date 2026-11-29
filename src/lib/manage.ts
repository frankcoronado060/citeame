import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

/** Carga la cita por su link privado, con consultorio, servicio y paciente. Solo para el servidor. */
export async function loadByToken(token: string) {
  if (!token || token.length < 16) return null;
  const db = await getDb();
  const [row] = await db
    .select({ appointment: schema.appointments, clinic: schema.clinics, service: schema.services, patient: schema.patients })
    .from(schema.appointments)
    .innerJoin(schema.clinics, eq(schema.appointments.clinicId, schema.clinics.id))
    .innerJoin(schema.patients, eq(schema.appointments.patientId, schema.patients.id))
    .leftJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
    .where(eq(schema.appointments.manageToken, token))
    .limit(1);
  return row ?? null;
}

export type ManagedAppointment = NonNullable<Awaited<ReturnType<typeof loadByToken>>>;

/** ¿Todavía se puede cambiar o cancelar en línea, según la política del consultorio? */
export function canSelfServe(row: ManagedAppointment, now = new Date()) {
  const { appointment, clinic } = row;
  if (appointment.status !== "pendiente" && appointment.status !== "confirmada") return false;
  return appointment.startsAt.getTime() - now.getTime() >= clinic.cancelNoticeHours * 3600_000;
}
