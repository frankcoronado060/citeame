import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { getMessages } from "@/i18n/server";
import { localDateStr, localTimeStr } from "@/lib/time";

function csv(rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    // Evita que Excel interprete fórmulas en datos escritos por pacientes.
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  // BOM para que Excel abra bien las tildes.
  return "﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
}

/** El doctor descarga sus pacientes o sus citas (portabilidad de datos). Funciona aunque la cuenta esté vencida: los datos son del doctor. */
export async function GET(req: Request) {
  const { m } = await getMessages();
  const t = m.panel.export;
  const current = await getCurrentUser();
  if (!current) return new Response(t.unauthorized, { status: 401 });
  const { clinic } = current;
  const tipo = new URL(req.url).searchParams.get("tipo");
  const db = await getDb();
  const tz = clinic.timezone;
  const today = localDateStr(new Date(), tz);

  if (tipo === "pacientes") {
    const rows = await db.select().from(schema.patients).where(eq(schema.patients.clinicId, clinic.id)).orderBy(asc(schema.patients.name));
    const body = csv([
      t.patientsHeader,
      ...rows.map((p) => [
        p.name,
        p.phone,
        p.email,
        m.common.referral[p.referral],
        p.notes,
        p.dataConsentAt ? `${localDateStr(p.dataConsentAt, tz)} (${p.dataConsentSource})` : t.no,
        localDateStr(p.createdAt, tz),
      ]),
    ]);
    return new Response(body, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${t.patientsFile}-${today}.csv"`, "Cache-Control": "no-store" },
    });
  }

  if (tipo === "citas") {
    const rows = await db
      .select({ a: schema.appointments, patient: schema.patients.name, phone: schema.patients.phone, service: schema.services.name })
      .from(schema.appointments)
      .innerJoin(schema.patients, eq(schema.appointments.patientId, schema.patients.id))
      .leftJoin(schema.services, eq(schema.appointments.serviceId, schema.services.id))
      .where(eq(schema.appointments.clinicId, clinic.id))
      .orderBy(asc(schema.appointments.startsAt));
    const body = csv([
      t.appointmentsHeader,
      ...rows.map((r) => [
        localDateStr(r.a.startsAt, tz),
        localTimeStr(r.a.startsAt, tz),
        r.patient,
        r.phone,
        r.service ?? "",
        m.common.status[r.a.status],
        m.common.source[r.a.source],
        r.a.priceCop,
        r.a.notes,
      ]),
    ]);
    return new Response(body, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${t.appointmentsFile}-${today}.csv"`, "Cache-Control": "no-store" },
    });
  }

  return new Response(t.invalidType, { status: 400 });
}
