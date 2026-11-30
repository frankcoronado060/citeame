import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const ACCESS_STATUSES = ["pendiente", "activa", "suspendida"] as const;
export const PLANS = ["piloto", "pro", "consultorio"] as const;
export type Plan = (typeof PLANS)[number];

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** Un consultorio es la cuenta que paga. Todo lo demás cuelga de aquí. */
export const clinics = pgTable("clinics", {
  id: id(),
  name: text("name").notNull(),
  doctorName: text("doctor_name").notNull(),
  slug: text("slug").notNull().unique(),
  specialty: text("specialty").notNull().default(""),
  city: text("city").notNull().default(""),
  address: text("address").notNull().default(""),
  phone: text("phone").notNull().default(""),
  whatsapp: text("whatsapp").notNull().default(""),
  timezone: text("timezone").notNull().default("America/Bogota"),
  // Página pública
  headline: text("headline").notNull().default(""),
  bio: text("bio").notNull().default(""),
  photoUrl: text("photo_url").notNull().default(""),
  instagram: text("instagram").notNull().default(""),
  tiktok: text("tiktok").notNull().default(""),
  pagePublished: boolean("page_published").notNull().default(true),
  // Recepcionista IA (fase 2)
  assistantName: text("assistant_name").notNull().default("Ceci"),
  assistantNotes: text("assistant_notes").notNull().default(""),
  minNoticeMinutes: integer("min_notice_minutes").notNull().default(120),
  assistantEnabled: boolean("assistant_enabled").notNull().default(true),
  // Id del número en WhatsApp Cloud API (Meta). Con él el webhook sabe a qué consultorio llega cada mensaje.
  whatsappPhoneNumberId: text("whatsapp_phone_number_id").unique(),
  // Link privado para ver la agenda en Google Calendar, iPhone u Outlook (solo lectura). Null = apagado.
  calendarToken: text("calendar_token").unique(),
  // Mostrar el nombre del paciente en ese calendario externo (por defecto no: son datos de salud).
  calendarShowNames: boolean("calendar_show_names").notNull().default(false),
  // Acceso: la cuenta solo funciona si el administrador la activó (después del pago) y no se ha vencido.
  accessStatus: text("access_status", { enum: ACCESS_STATUSES }).notNull().default("pendiente"),
  plan: text("plan", { enum: PLANS }).notNull().default("pro"),
  paidUntil: timestamp("paid_until", { withTimezone: true }),
  adminNotes: text("admin_notes").notNull().default(""),
  // Política que ve el paciente al cambiar o cancelar.
  cancelNoticeHours: integer("cancel_notice_hours").notNull().default(12),
  createdAt: createdAt(),
});

export const users = pgTable(
  "users",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["owner", "staff"] }).notNull().default("owner"),
    sessionVersion: integer("session_version").notNull().default(1),
    // Contraseña temporal puesta por el administrador: hay que cambiarla al entrar.
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    // Idioma preferido (es, en, fr): se guarda al elegirlo en el selector. Se usa para sus correos.
    locale: text("locale").notNull().default("es"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)],
);

export const services = pgTable(
  "services",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    durationMin: integer("duration_min").notNull().default(30),
    priceCop: integer("price_cop").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("services_clinic_idx").on(t.clinicId)],
);

/** Bloques de atención por día de la semana (0 = domingo). Puede haber varios por día. */
export const workingHours = pgTable(
  "working_hours",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    start: text("start").notNull(), // "08:00"
    end: text("end").notNull(), // "12:00"
  },
  (t) => [index("hours_clinic_idx").on(t.clinicId)],
);

export const faqs = pgTable(
  "faqs",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("faqs_clinic_idx").on(t.clinicId)],
);

export const REFERRALS = [
  "instagram",
  "tiktok",
  "google",
  "referido",
  "whatsapp",
  "otro",
] as const;
export type Referral = (typeof REFERRALS)[number];

export const patients = pgTable(
  "patients",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    email: text("email").notNull().default(""),
    // Solo notas administrativas. Citéame no guarda historia clínica.
    notes: text("notes").notNull().default(""),
    referral: text("referral", { enum: REFERRALS }).notNull().default("otro"),
    // Autorización de tratamiento de datos (Ley 1581): cuándo, por dónde y qué texto aceptó.
    dataConsentAt: timestamp("data_consent_at", { withTimezone: true }),
    dataConsentSource: text("data_consent_source", { enum: ["pagina", "whatsapp", "presencial"] }),
    dataConsentVersion: text("data_consent_version").notNull().default(""),
    // Si la autorización fue presencial: el usuario del panel que la marcó.
    dataConsentByUserId: uuid("data_consent_by_user_id").references(() => users.id, { onDelete: "set null" }),
    // Si se eligió pedirla por WhatsApp: cuándo se pidió (el envío llega en la fase 2).
    dataConsentRequestedAt: timestamp("data_consent_requested_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("patients_clinic_phone_idx").on(t.clinicId, t.phone)],
);

export const APPOINTMENT_STATUSES = [
  "pendiente",
  "confirmada",
  "completada",
  "no_asistio",
  "cancelada",
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
/** Estados que ocupan el horario. Las canceladas, completadas y no asistidas no lo ocupan. */
export const ACTIVE_APPOINTMENT_STATUSES = ["pendiente", "confirmada"] as const;

export const DEPOSIT_STATUSES = ["no_aplica", "pendiente", "pagado", "reembolsado"] as const;

export const CONVERSATION_STATUSES = ["ia", "pasada_a_doctor", "urgente", "tomada_por_humano"] as const;

/** Versión del texto de autorización de datos que se muestra al reservar. Cambiarla si cambia el texto. */
export const DATA_CONSENT_VERSION = "2026-11-28";

export const appointments = pgTable(
  "appointments",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id").references(() => services.id, {
      onDelete: "set null",
    }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    status: text("status", { enum: APPOINTMENT_STATUSES })
      .notNull()
      .default("pendiente"),
    source: text("source", { enum: ["panel", "pagina", "whatsapp"] })
      .notNull()
      .default("panel"),
    notes: text("notes").notNull().default(""),
    // Valor de la consulta al momento de agendar: alimenta el contador de "plata recuperada".
    priceCop: integer("price_cop").notNull().default(0),
    // Anticipo opcional (fase 3, Wompi).
    depositCop: integer("deposit_cop").notNull().default(0),
    depositStatus: text("deposit_status", { enum: DEPOSIT_STATUSES }).notNull().default("no_aplica"),
    paymentRef: text("payment_ref").notNull().default(""),
    // Link privado para que el paciente vea, cambie o cancele su cita sin llamar.
    manageToken: text("manage_token").unique(),
    // La cita llenó un espacio liberado con la lista de espera: suma a la "plata recuperada".
    recovered: boolean("recovered").notNull().default(false),
    // Sobrecupo: el doctor agendó a propósito sobre otra cita. Solo desde el panel; no cuenta en la regla de choques.
    overbooked: boolean("sobrecupo").notNull().default(false),
    // Cuándo se envió el recordatorio automático (WhatsApp o correo). Vacío = todavía no.
    reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("appointments_clinic_start_idx").on(t.clinicId, t.startsAt), index("appointments_patient_start_idx").on(t.patientId, t.startsAt)],
);

/**
 * Horario apartado temporalmente (p. ej. 30 min mientras el paciente paga el anticipo).
 * Mientras no venza, cuenta como ocupado en la disponibilidad.
 */
export const slotHolds = pgTable(
  "slot_holds",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    patientId: uuid("patient_id").references(() => patients.id, { onDelete: "cascade" }),
    phone: text("phone").notNull().default(""),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    appointmentId: uuid("appointment_id").references(() => appointments.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("slot_holds_clinic_idx").on(t.clinicId, t.expiresAt)],
);

/** Números autorizados (doctor, secretaria) que pueden hablarle al asistente y tomar conversaciones. */
export const clinicContacts = pgTable(
  "clinic_contacts",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    role: text("role", { enum: ["doctor", "secretaria"] }).notNull().default("doctor"),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("clinic_contacts_clinic_phone_idx").on(t.clinicId, t.phone)],
);

/** Lista de espera por consultorio: se usa para llenar cancelaciones (fase 3). */
export const waitlist = pgTable(
  "waitlist",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    // Día o franja que pidió el paciente (cualquiera de los dos puede ir vacío).
    preferredDate: text("preferred_date"), // "YYYY-MM-DD"
    preferredSlot: text("preferred_slot", { enum: ["manana", "tarde", "cualquiera"] }).notNull().default("cualquiera"),
    preference: text("preference").notNull().default(""), // detalle en texto libre
    status: text("status", { enum: ["activa", "avisada", "agendada", "retirada"] })
      .notNull()
      .default("activa"),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("waitlist_clinic_status_idx").on(t.clinicId, t.status)],
);

/**
 * Conversaciones de WhatsApp (fase 2). La IA solo atiende lo administrativo: si el paciente
 * pregunta algo médico o urgente, responde un mensaje fijo y la conversación pasa al doctor.
 */
export const conversations = pgTable(
  "conversations",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    patientId: uuid("patient_id").references(() => patients.id, { onDelete: "set null" }),
    channel: text("channel", { enum: ["whatsapp"] }).notNull().default("whatsapp"),
    phone: text("phone").notNull(),
    status: text("status", { enum: CONVERSATION_STATUSES }).notNull().default("ia"),
    handoffReason: text("handoff_reason", { enum: ["medica", "urgencia", "pedido_paciente", "otra"] }),
    takenByContactId: uuid("taken_by_contact_id").references(() => clinicContacts.id, { onDelete: "set null" }),
    handedOffAt: timestamp("handed_off_at", { withTimezone: true }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
    // Idioma en que escribe el paciente (es, en, fr). Ceci responde en ese idioma.
    locale: text("locale").notNull().default("es"),
    createdAt: createdAt(),
  },
  (t) => [
    index("conversations_clinic_status_idx").on(t.clinicId, t.status),
    index("conversations_clinic_phone_idx").on(t.clinicId, t.phone),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: id(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["paciente", "asistente", "doctor", "sistema"] }).notNull(),
    body: text("body").notNull(),
    externalId: text("external_id").notNull().default(""), // id del mensaje en WhatsApp
    createdAt: createdAt(),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

/** Días u horas bloqueadas (vacaciones, congreso, almuerzo largo...). */
export const timeOff = pgTable(
  "time_off",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    reason: text("reason").notNull().default(""),
  },
  (t) => [index("time_off_clinic_idx").on(t.clinicId)],
);

/** Administradores de Citéame (Frank y su equipo). Separados de los usuarios de los consultorios. */
export const admins = pgTable("admins", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  // Verificación en dos pasos (app de autenticación) y códigos de recuperación (guardados con hash).
  totpSecret: text("totp_secret"),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  recoveryCodes: text("recovery_codes").notNull().default("[]"),
  // Subirla cierra todas las sesiones abiertas (al cambiar contraseña).
  sessionVersion: integer("session_version").notNull().default(1),
  createdAt: createdAt(),
});

/** Intentos fallidos de inicio de sesión, para bloquear temporalmente a quien intente adivinar. */
export const loginAttempts = pgTable("login_attempts", {
  key: text("key").primaryKey(), // "doctor:correo" o "admin:correo"
  failures: integer("failures").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Links para recuperar la contraseña. Se guarda solo el hash del token; vence en 1 hora y sirve una vez. */
export const passwordResets = pgTable(
  "password_resets",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("password_resets_user_idx").on(t.userId)],
);

/** Celulares o computadores donde un usuario del panel activó las notificaciones (Web Push). */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("push_subscriptions_clinic_idx").on(t.clinicId)],
);

/** Eventos para limitar abusos (p. ej. reservas desde la página pública), por clave y ventana de tiempo. */
export const rateEvents = pgTable(
  "rate_events",
  {
    id: id(),
    key: text("key").notNull(), // "reserva:ip:1.2.3.4"
    createdAt: createdAt(),
  },
  (t) => [index("rate_events_key_idx").on(t.key, t.createdAt)],
);

/** Códigos de acceso que el administrador entrega a un doctor después de que paga. */
export const accessCodes = pgTable("access_codes", {
  id: id(),
  code: text("code").notNull().unique(),
  plan: text("plan", { enum: PLANS }).notNull().default("pro"),
  months: integer("months").notNull().default(1),
  note: text("note").notNull().default(""), // p. ej. "Dra. Ana, pagó por Nequi el 28 nov"
  createdByAdminId: uuid("created_by_admin_id").references(() => admins.id, { onDelete: "set null" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  usedByClinicId: uuid("used_by_clinic_id").references(() => clinics.id, { onDelete: "set null" }),
  usedAt: timestamp("used_at", { withTimezone: true }),
  revoked: boolean("revoked").notNull().default(false),
  createdAt: createdAt(),
});

/** Historial de activaciones y pagos registrados por el administrador. */
export const accessEvents = pgTable(
  "access_events",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["activada", "extendida", "suspendida", "codigo", "plan", "contrasena", "pago"] }).notNull(),
    detail: text("detail").notNull().default(""),
    adminId: uuid("admin_id").references(() => admins.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("access_events_clinic_idx").on(t.clinicId, t.createdAt)],
);

export const PAYMENT_STATUSES = ["pendiente", "aprobado", "rechazado", "anulado", "error"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Pagos de la mensualidad de Citéame hechos por el doctor (Wompi). */
export const payments = pgTable(
  "payments",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    reference: text("reference").notNull().unique(),
    plan: text("plan", { enum: PLANS }).notNull(),
    months: integer("months").notNull(),
    amountCop: integer("amount_cop").notNull(),
    status: text("status", { enum: PAYMENT_STATUSES }).notNull().default("pendiente"),
    provider: text("provider").notNull().default("wompi"),
    providerTransactionId: text("provider_transaction_id"),
    paymentMethod: text("payment_method"),
    // Cuándo se sumaron los meses a la cuenta. Evita sumarlos dos veces si Wompi repite el aviso.
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payments_clinic_idx").on(t.clinicId, t.createdAt)],
);

export type Payment = typeof payments.$inferSelect;

/** Registro de lo que hizo la asistente (herramientas, pases al doctor, urgencias, errores) para revisar el piloto. */
export const assistantEvents = pgTable(
  "assistant_events",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id").references(() => conversations.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["herramienta", "pase_doctor", "urgencia", "autorizacion", "error", "modelo"] }).notNull(),
    name: text("name").notNull().default(""),
    input: text("input").notNull().default(""),
    output: text("output").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("assistant_events_conversation_idx").on(t.conversationId, t.createdAt), index("assistant_events_clinic_kind_idx").on(t.clinicId, t.kind, t.createdAt)],
);

/**
 * Registro de auditoría (solo se agregan filas; la base impide cambiarlas o borrarlas).
 * Sin datos clínicos, contraseñas ni tokens: ids, acción, módulo y cambios de fecha/estado.
 */
export const AUDIT_ACTORS = ["usuario", "paciente", "ceci", "admin", "sistema"] as const;
export const auditEvents = pgTable(
  "audit_events",
  {
    id: id(),
    clinicId: uuid("clinic_id"),
    actorType: text("actor_type", { enum: AUDIT_ACTORS }).notNull(),
    actorId: text("actor_id").notNull().default(""),
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull().default(""),
    resourceId: text("resource_id").notNull().default(""),
    module: text("module").notNull(),
    ok: boolean("ok").notNull().default(true),
    detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("audit_events_clinic_idx").on(t.clinicId, t.createdAt), index("audit_events_resource_idx").on(t.resourceType, t.resourceId)],
);

export type Clinic = typeof clinics.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Service = typeof services.$inferSelect;
export type WorkingHour = typeof workingHours.$inferSelect;
export type Patient = typeof patients.$inferSelect;
export type Appointment = typeof appointments.$inferSelect;
export type Faq = typeof faqs.$inferSelect;

/* ───────────── Galería y procedimientos (página pública) ───────────── */

const bytea = customType<{ data: Buffer; driverData: Buffer | Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (v) => (Buffer.isBuffer(v) ? v : Buffer.from(v)),
});

/**
 * Fotos subidas por el doctor, guardadas en la base (ya reducidas a ~1600 px en el navegador).
 * Así entran en los respaldos y funcionan igual en local y en Supabase. Con muchos consultorios
 * conviene moverlas a un almacenamiento de archivos (ver README).
 */
export const mediaFiles = pgTable(
  "media_files",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    mime: text("mime").notNull(),
    bytes: integer("bytes").notNull(),
    data: bytea("data").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("media_files_clinic_idx").on(t.clinicId)],
);

export const procedures = pgTable(
  "procedures",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    durationText: text("duration_text").notNull().default(""), // "45 minutos", "2 sesiones"
    priceFromCop: integer("price_from_cop").notNull().default(0),
    active: boolean("active").notNull().default(true),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("procedures_clinic_idx").on(t.clinicId)],
);

export const galleryItems = pgTable(
  "gallery_items",
  {
    id: id(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["foto", "video"] }).notNull(),
    mediaFileId: uuid("media_file_id").references(() => mediaFiles.id, { onDelete: "cascade" }),
    videoUrl: text("video_url").notNull().default(""),
    caption: text("caption").notNull().default(""),
    procedureId: uuid("procedure_id").references(() => procedures.id, { onDelete: "set null" }),
    // Si en la foto aparece un paciente, el doctor declara que tiene su autorización escrita.
    showsPatient: boolean("shows_patient").notNull().default(false),
    patientConsent: boolean("patient_consent").notNull().default(false),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("gallery_items_clinic_idx").on(t.clinicId)],
);

export type Procedure = typeof procedures.$inferSelect;
export type GalleryItem = typeof galleryItems.$inferSelect;
