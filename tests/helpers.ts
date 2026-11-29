import { getDb, schema } from "@/db";

/** Crea un consultorio de prueba con horario lunes a viernes 8–12 y 2–6, y un servicio de 30 min. */
export async function createClinic(overrides: Partial<typeof schema.clinics.$inferInsert> = {}) {
  const db = await getDb();
  const slug = `prueba-${Math.random().toString(36).slice(2, 8)}`;
  const [clinic] = await db
    .insert(schema.clinics)
    .values({ name: "Consultorio Prueba", doctorName: "Dra. Prueba", slug, minNoticeMinutes: 0, ...overrides })
    .returning();
  const hours = [1, 2, 3, 4, 5].flatMap((weekday) => [
    { clinicId: clinic.id, weekday, start: "08:00", end: "12:00" },
    { clinicId: clinic.id, weekday, start: "14:00", end: "18:00" },
  ]);
  await db.insert(schema.workingHours).values(hours);
  const [service] = await db.insert(schema.services).values({ clinicId: clinic.id, name: "Consulta", durationMin: 30, priceCop: 100_000 }).returning();
  const [patient] = await db.insert(schema.patients).values({ clinicId: clinic.id, name: "Paciente Prueba", phone: `57300${Math.floor(Math.random() * 1e7)}` }).returning();
  return { clinic, service, patient };
}
