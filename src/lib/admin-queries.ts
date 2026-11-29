import "server-only";
import { and, asc, count, desc, eq, gte, ne, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

const { clinics, users, patients, appointments, conversations } = schema;

// En consultas de una sola tabla Drizzle no pone el nombre de la tabla en la columna;
// dentro de las subconsultas hay que nombrarla completa para que se refiera al consultorio.
const CLINIC_ID = sql.raw('"clinics"."id"');

/**
 * Datos para el administrador. Solo métricas y configuración: nunca nombres de pacientes ni
 * contenido de conversaciones (de esos datos el responsable es cada doctor, Ley 1581).
 */
export async function listClinicsForAdmin(now: Date) {
  const db = await getDb();
  const since30 = new Date(now.getTime() - 30 * 86_400_000);
  return db
    .select({
      id: clinics.id,
      name: clinics.name,
      doctorName: clinics.doctorName,
      specialty: clinics.specialty,
      city: clinics.city,
      slug: clinics.slug,
      accessStatus: clinics.accessStatus,
      plan: clinics.plan,
      paidUntil: clinics.paidUntil,
      phone: clinics.phone,
      createdAt: clinics.createdAt,
      ownerEmail: sql<string>`(select email from users u where u.clinic_id = ${CLINIC_ID} and u.role = 'owner' order by u.created_at limit 1)`,
      patients: sql<number>`(select count(*) from patients p where p.clinic_id = ${CLINIC_ID})`.mapWith(Number),
      appts30: sql<number>`(select count(*) from appointments a where a.clinic_id = ${CLINIC_ID} and a.created_at >= ${since30} and a.status <> 'cancelada')`.mapWith(Number),
      online30: sql<number>`(select count(*) from appointments a where a.clinic_id = ${CLINIC_ID} and a.created_at >= ${since30} and a.source <> 'panel')`.mapWith(Number),
      convs30: sql<number>`(select count(*) from conversations c where c.clinic_id = ${CLINIC_ID} and c.last_message_at >= ${since30})`.mapWith(Number),
      lastActivity: sql<Date | null>`greatest(
        (select max(a.created_at) from appointments a where a.clinic_id = ${CLINIC_ID}),
        (select max(c.last_message_at) from conversations c where c.clinic_id = ${CLINIC_ID})
      )`.mapWith((v) => (v ? new Date(v) : null)),
    })
    .from(clinics)
    .orderBy(desc(clinics.createdAt));
}

export async function clinicForAdmin(clinicId: string, now: Date) {
  const db = await getDb();
  const [clinic] = await db.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);
  if (!clinic) return null;
  const since30 = new Date(now.getTime() - 30 * 86_400_000);
  const since90 = new Date(now.getTime() - 90 * 86_400_000);

  const [team, services, hours, faqsCount, events, byStatus, bySource, byReferral, convStatus, totals, recovered] = await Promise.all([
    db.select({ name: users.name, email: users.email, role: users.role, createdAt: users.createdAt }).from(users).where(eq(users.clinicId, clinicId)),
    db.select().from(schema.services).where(eq(schema.services.clinicId, clinicId)).orderBy(asc(schema.services.createdAt)),
    db.select().from(schema.workingHours).where(eq(schema.workingHours.clinicId, clinicId)),
    db.select({ n: count() }).from(schema.faqs).where(eq(schema.faqs.clinicId, clinicId)),
    db.select().from(schema.accessEvents).where(eq(schema.accessEvents.clinicId, clinicId)).orderBy(desc(schema.accessEvents.createdAt)).limit(20),
    db
      .select({ status: appointments.status, n: count() })
      .from(appointments)
      .where(and(eq(appointments.clinicId, clinicId), gte(appointments.startsAt, since90), sql`${appointments.startsAt} < ${now}`))
      .groupBy(appointments.status),
    db
      .select({ source: appointments.source, n: count() })
      .from(appointments)
      .where(and(eq(appointments.clinicId, clinicId), gte(appointments.createdAt, since30)))
      .groupBy(appointments.source),
    db
      .select({ referral: patients.referral, n: count() })
      .from(patients)
      .where(and(eq(patients.clinicId, clinicId), gte(patients.createdAt, since90)))
      .groupBy(patients.referral),
    db
      .select({ status: conversations.status, n: count() })
      .from(conversations)
      .where(and(eq(conversations.clinicId, clinicId), gte(conversations.lastMessageAt, since30)))
      .groupBy(conversations.status),
    db
      .select({
        patients: sql<number>`(select count(*) from patients where clinic_id = ${clinicId})`.mapWith(Number),
        upcoming: sql<number>`(select count(*) from appointments where clinic_id = ${clinicId} and starts_at >= ${now} and status <> 'cancelada')`.mapWith(Number),
        consented: sql<number>`(select count(*) from patients where clinic_id = ${clinicId} and data_consent_at is not null)`.mapWith(Number),
      })
      .from(clinics)
      .where(eq(clinics.id, clinicId)),
    db
      .select({ total: sql<number>`coalesce(sum(${appointments.priceCop}), 0)`.mapWith(Number) })
      .from(appointments)
      .where(and(eq(appointments.clinicId, clinicId), eq(appointments.recovered, true), ne(appointments.status, "cancelada"))),
  ]);

  return {
    clinic,
    team,
    services,
    hours,
    faqsCount: faqsCount[0].n,
    events,
    byStatus,
    bySource,
    byReferral,
    convStatus,
    totals: totals[0],
    recoveredCop: recovered[0].total,
  };
}

export async function listAccessCodes() {
  const db = await getDb();
  return db
    .select({
      id: schema.accessCodes.id,
      code: schema.accessCodes.code,
      plan: schema.accessCodes.plan,
      months: schema.accessCodes.months,
      note: schema.accessCodes.note,
      expiresAt: schema.accessCodes.expiresAt,
      usedAt: schema.accessCodes.usedAt,
      revoked: schema.accessCodes.revoked,
      createdAt: schema.accessCodes.createdAt,
      usedByName: clinics.doctorName,
      usedById: clinics.id,
    })
    .from(schema.accessCodes)
    .leftJoin(clinics, eq(schema.accessCodes.usedByClinicId, clinics.id))
    .orderBy(desc(schema.accessCodes.createdAt))
    .limit(300);
}

/** Últimos pagos en línea (Wompi) con el nombre del consultorio. Sin datos de pacientes. */
export async function listPayments(limit = 200) {
  const db = await getDb();
  return db
    .select({
      id: schema.payments.id,
      reference: schema.payments.reference,
      plan: schema.payments.plan,
      months: schema.payments.months,
      amountCop: schema.payments.amountCop,
      status: schema.payments.status,
      paymentMethod: schema.payments.paymentMethod,
      providerTransactionId: schema.payments.providerTransactionId,
      createdAt: schema.payments.createdAt,
      clinicId: schema.payments.clinicId,
      clinicName: schema.clinics.name,
      doctorName: schema.clinics.doctorName,
    })
    .from(schema.payments)
    .innerJoin(schema.clinics, eq(schema.clinics.id, schema.payments.clinicId))
    .orderBy(desc(schema.payments.createdAt))
    .limit(limit);
}
