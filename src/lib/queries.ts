import "server-only";
import { and, asc, count, desc, eq, gte, ilike, lt, ne, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { addDays, localDateStr, zonedToUtc } from "./time";

const { appointments, patients, services } = schema;

const appointmentSelect = {
  id: appointments.id,
  startsAt: appointments.startsAt,
  endsAt: appointments.endsAt,
  status: appointments.status,
  source: appointments.source,
  notes: appointments.notes,
  manageToken: appointments.manageToken,
  recovered: appointments.recovered,
  patientId: patients.id,
  patientName: patients.name,
  patientPhone: patients.phone,
  serviceName: services.name,
};

export type AppointmentRow = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  source: string;
  notes: string;
  manageToken: string | null;
  recovered: boolean;
  patientId: string;
  patientName: string;
  patientPhone: string;
  serviceName: string | null;
};

export async function appointmentsBetween(clinicId: string, from: Date, to: Date): Promise<AppointmentRow[]> {
  const db = await getDb();
  return db
    .select(appointmentSelect)
    .from(appointments)
    .innerJoin(patients, eq(appointments.patientId, patients.id))
    .leftJoin(services, eq(appointments.serviceId, services.id))
    .where(and(eq(appointments.clinicId, clinicId), gte(appointments.startsAt, from), lt(appointments.startsAt, to)))
    .orderBy(asc(appointments.startsAt));
}

export async function dayRange(dateStr: string, tz: string) {
  return { from: zonedToUtc(dateStr, "00:00", tz), to: zonedToUtc(addDays(dateStr, 1), "00:00", tz) };
}

export async function dashboardStats(clinicId: string, tz: string, now: Date) {
  const db = await getDb();
  const today = localDateStr(now, tz);
  const weekEnd = zonedToUtc(addDays(today, 7), "00:00", tz);
  const since30 = zonedToUtc(addDays(today, -30), "00:00", tz);
  const since90 = zonedToUtc(addDays(today, -90), "00:00", tz);

  const [pending] = await db
    .select({ n: count() })
    .from(appointments)
    .where(and(eq(appointments.clinicId, clinicId), eq(appointments.status, "pendiente"), gte(appointments.startsAt, now)));

  const [next7] = await db
    .select({ n: count() })
    .from(appointments)
    .where(
      and(
        eq(appointments.clinicId, clinicId),
        ne(appointments.status, "cancelada"),
        gte(appointments.startsAt, now),
        lt(appointments.startsAt, weekEnd),
      ),
    );

  const past30 = await db
    .select({ status: appointments.status, n: count() })
    .from(appointments)
    .where(and(eq(appointments.clinicId, clinicId), gte(appointments.startsAt, since30), lt(appointments.startsAt, now)))
    .groupBy(appointments.status);
  const attended = past30.find((r) => r.status === "completada")?.n ?? 0;
  const noShow = past30.find((r) => r.status === "no_asistio")?.n ?? 0;

  const referrals = await db
    .select({ referral: patients.referral, n: count() })
    .from(patients)
    .where(and(eq(patients.clinicId, clinicId), gte(patients.createdAt, since90)))
    .groupBy(patients.referral)
    .orderBy(desc(count()));

  const [online] = await db
    .select({ n: count() })
    .from(appointments)
    .where(and(eq(appointments.clinicId, clinicId), ne(appointments.source, "panel"), gte(appointments.createdAt, since30)));

  return {
    pending: pending.n,
    next7: next7.n,
    noShowRate: attended + noShow > 0 ? Math.round((noShow / (attended + noShow)) * 100) : null,
    referrals,
    onlineBookings30: online.n,
  };
}

export async function upcomingPending(clinicId: string, now: Date, limit = 6) {
  const db = await getDb();
  return db
    .select(appointmentSelect)
    .from(appointments)
    .innerJoin(patients, eq(appointments.patientId, patients.id))
    .leftJoin(services, eq(appointments.serviceId, services.id))
    .where(and(eq(appointments.clinicId, clinicId), eq(appointments.status, "pendiente"), gte(appointments.startsAt, now)))
    .orderBy(asc(appointments.startsAt))
    .limit(limit);
}

export async function listPatients(clinicId: string, q: string, now: Date) {
  const db = await getDb();
  const search = q.trim();
  const where = search
    ? and(eq(patients.clinicId, clinicId), or(ilike(patients.name, `%${search}%`), ilike(patients.phone, `%${search.replace(/\D/g, "") || search}%`)))
    : eq(patients.clinicId, clinicId);

  return db
    .select({
      id: patients.id,
      name: patients.name,
      phone: patients.phone,
      referral: patients.referral,
      notes: patients.notes,
      createdAt: patients.createdAt,
      dataConsentAt: patients.dataConsentAt,
      total: sql<number>`count(${appointments.id}) filter (where ${appointments.status} <> 'cancelada')`.mapWith(Number),
      noShows: sql<number>`count(${appointments.id}) filter (where ${appointments.status} = 'no_asistio')`.mapWith(Number),
      last: sql<Date | null>`max(${appointments.startsAt}) filter (where ${appointments.startsAt} < ${now} and ${appointments.status} <> 'cancelada')`.mapWith(
        (v) => (v ? new Date(v) : null),
      ),
      next: sql<Date | null>`min(${appointments.startsAt}) filter (where ${appointments.startsAt} >= ${now} and ${appointments.status} <> 'cancelada')`.mapWith(
        (v) => (v ? new Date(v) : null),
      ),
    })
    .from(patients)
    .leftJoin(appointments, eq(appointments.patientId, patients.id))
    .where(where)
    .groupBy(patients.id)
    .orderBy(asc(patients.name))
    .limit(300);
}

export async function patientOptions(clinicId: string) {
  const db = await getDb();
  return db
    .select({ id: patients.id, name: patients.name, phone: patients.phone })
    .from(patients)
    .where(eq(patients.clinicId, clinicId))
    .orderBy(asc(patients.name))
    .limit(1000);
}

export async function clinicServices(clinicId: string, onlyActive = false) {
  const db = await getDb();
  return db
    .select()
    .from(services)
    .where(onlyActive ? and(eq(services.clinicId, clinicId), eq(services.active, true)) : eq(services.clinicId, clinicId))
    .orderBy(asc(services.createdAt));
}

export async function clinicHours(clinicId: string) {
  const db = await getDb();
  return db
    .select()
    .from(schema.workingHours)
    .where(eq(schema.workingHours.clinicId, clinicId))
    .orderBy(asc(schema.workingHours.weekday), asc(schema.workingHours.start));
}

export async function clinicFaqs(clinicId: string) {
  const db = await getDb();
  return db.select().from(schema.faqs).where(eq(schema.faqs.clinicId, clinicId)).orderBy(asc(schema.faqs.createdAt));
}

export async function clinicTimeOff(clinicId: string, now: Date) {
  const db = await getDb();
  return db
    .select()
    .from(schema.timeOff)
    .where(and(eq(schema.timeOff.clinicId, clinicId), gte(schema.timeOff.endsAt, now)))
    .orderBy(asc(schema.timeOff.startsAt));
}

// Las conversaciones del doctor o la secretaria con su asistente no van en la bandeja de pacientes.
const NOT_STAFF_CHAT = sql`not exists (select 1 from clinic_contacts cc where cc.clinic_id = ${schema.conversations.clinicId} and cc.phone = ${schema.conversations.phone})`;

const STATUS_ORDER = sql`case ${schema.conversations.status} when 'urgente' then 0 when 'pasada_a_doctor' then 1 when 'tomada_por_humano' then 2 else 3 end`;

export async function listConversations(clinicId: string) {
  const db = await getDb();
  return db
    .select({
      id: schema.conversations.id,
      phone: schema.conversations.phone,
      status: schema.conversations.status,
      handoffReason: schema.conversations.handoffReason,
      lastMessageAt: schema.conversations.lastMessageAt,
      patientName: patients.name,
      lastBody: sql<string>`(select body from messages m where m.conversation_id = ${schema.conversations.id} and m.role <> 'sistema' order by m.created_at desc limit 1)`,
    })
    .from(schema.conversations)
    .leftJoin(patients, eq(schema.conversations.patientId, patients.id))
    .where(and(eq(schema.conversations.clinicId, clinicId), NOT_STAFF_CHAT))
    .orderBy(STATUS_ORDER, desc(schema.conversations.lastMessageAt))
    .limit(200);
}

export async function conversationDetail(clinicId: string, id: string) {
  const db = await getDb();
  const [conv] = await db
    .select({ conversation: schema.conversations, patient: patients })
    .from(schema.conversations)
    .leftJoin(patients, eq(schema.conversations.patientId, patients.id))
    .where(and(eq(schema.conversations.id, id), eq(schema.conversations.clinicId, clinicId)))
    .limit(1);
  if (!conv) return null;
  const [msgs, events] = await Promise.all([
    db.select().from(schema.messages).where(eq(schema.messages.conversationId, id)).orderBy(asc(schema.messages.createdAt)),
    db
      .select()
      .from(schema.assistantEvents)
      .where(eq(schema.assistantEvents.conversationId, id))
      .orderBy(asc(schema.assistantEvents.createdAt)),
  ]);
  return { ...conv, messages: msgs, events };
}

export async function pendingConversationsCount(clinicId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ n: count() })
    .from(schema.conversations)
    .where(and(eq(schema.conversations.clinicId, clinicId), or(eq(schema.conversations.status, "urgente"), eq(schema.conversations.status, "pasada_a_doctor"))));
  return row.n;
}

export async function clinicBySlug(slug: string) {
  const db = await getDb();
  const [clinic] = await db.select().from(schema.clinics).where(eq(schema.clinics.slug, slug)).limit(1);
  return clinic ?? null;
}

export async function listWaitlist(clinicId: string) {
  const db = await getDb();
  return db
    .select({
      id: schema.waitlist.id,
      status: schema.waitlist.status,
      preferredDate: schema.waitlist.preferredDate,
      preferredSlot: schema.waitlist.preferredSlot,
      preference: schema.waitlist.preference,
      createdAt: schema.waitlist.createdAt,
      serviceId: schema.waitlist.serviceId,
      serviceName: services.name,
      patientName: patients.name,
      patientPhone: patients.phone,
      patientConsent: patients.dataConsentAt,
    })
    .from(schema.waitlist)
    .innerJoin(patients, eq(schema.waitlist.patientId, patients.id))
    .leftJoin(services, eq(schema.waitlist.serviceId, services.id))
    .where(and(eq(schema.waitlist.clinicId, clinicId), or(eq(schema.waitlist.status, "activa"), eq(schema.waitlist.status, "avisada"))))
    .orderBy(asc(schema.waitlist.createdAt));
}

/** Plata recuperada: valor de las citas que llenaron espacios con la lista de espera. */
export async function recoveredMoney(clinicId: string, since: Date | null) {
  const db = await getDb();
  const conds = [eq(appointments.clinicId, clinicId), eq(appointments.recovered, true), ne(appointments.status, "cancelada")];
  if (since) conds.push(gte(appointments.createdAt, since));
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${appointments.priceCop}), 0)`.mapWith(Number), n: count() })
    .from(appointments)
    .where(and(...conds));
  return row;
}

export async function clinicProcedures(clinicId: string, onlyActive = false) {
  const db = await getDb();
  return db
    .select()
    .from(schema.procedures)
    .where(onlyActive ? and(eq(schema.procedures.clinicId, clinicId), eq(schema.procedures.active, true)) : eq(schema.procedures.clinicId, clinicId))
    .orderBy(asc(schema.procedures.position), asc(schema.procedures.createdAt));
}

export async function clinicGallery(clinicId: string) {
  const db = await getDb();
  return db
    .select()
    .from(schema.galleryItems)
    .where(eq(schema.galleryItems.clinicId, clinicId))
    .orderBy(asc(schema.galleryItems.position), asc(schema.galleryItems.createdAt));
}

/** Buscador público: solo consultorios activos (pagados) y con página publicada. */
// En consultas de una sola tabla Drizzle no pone el nombre de la tabla; en subconsultas hay que nombrarla.
const CLINICS_ID = sql.raw('"clinics"."id"');

export async function searchProfessionals(q: string, specialty: string, city: string) {
  const db = await getDb();
  const now = new Date();
  const conds = [
    eq(schema.clinics.accessStatus, "activa"),
    eq(schema.clinics.pagePublished, true),
    gte(schema.clinics.paidUntil, now),
  ];
  // Sin tildes ni mayúsculas: "acne" encuentra "Acné". Se escapan % y _ para que cuenten como texto.
  const text = q.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[\\%_]/g, (c) => "\\" + c);
  if (text) {
    const like = `%${text}%`;
    const plain = (col: SQL | AnyColumn) => sql`translate(lower(coalesce(${col}, '')), 'áéíóúüñ', 'aeiouun')`;
    conds.push(
      or(
        sql`${plain(schema.clinics.doctorName)} like ${like}`,
        sql`${plain(schema.clinics.name)} like ${like}`,
        sql`${plain(schema.clinics.specialty)} like ${like}`,
        sql`${plain(schema.clinics.headline)} like ${like}`,
        sql`exists (select 1 from procedures p where p.clinic_id = ${CLINICS_ID} and p.active and (${plain(sql`p.name`)} like ${like} or ${plain(sql`p.description`)} like ${like}))`,
      )!,
    );
  }
  if (specialty) conds.push(ilike(schema.clinics.specialty, specialty));
  if (city) conds.push(ilike(schema.clinics.city, city));
  return db
    .select({
      slug: schema.clinics.slug,
      doctorName: schema.clinics.doctorName,
      specialty: schema.clinics.specialty,
      city: schema.clinics.city,
      headline: schema.clinics.headline,
      photoUrl: schema.clinics.photoUrl,
      procedures: sql<string | null>`(select string_agg(p.name, ' · ' order by p.position) from procedures p where p.clinic_id = ${CLINICS_ID} and p.active)`,
    })
    .from(schema.clinics)
    .where(and(...conds))
    .orderBy(asc(schema.clinics.doctorName))
    .limit(60);
}

/** Especialidades y ciudades con al menos un profesional visible, para los filtros del buscador. */
export async function directoryFacets() {
  const db = await getDb();
  const now = new Date();
  const rows = await db
    .select({ specialty: schema.clinics.specialty, city: schema.clinics.city })
    .from(schema.clinics)
    .where(and(eq(schema.clinics.accessStatus, "activa"), eq(schema.clinics.pagePublished, true), gte(schema.clinics.paidUntil, now)));
  const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  return { specialties: uniq(rows.map((r) => r.specialty)), cities: uniq(rows.map((r) => r.city)) };
}
