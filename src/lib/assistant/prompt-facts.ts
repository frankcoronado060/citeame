/**
 * Datos que se le dan a Ceci ya resueltos, para que no adivine:
 * qué falta en el perfil del consultorio y qué sabemos ya del paciente.
 * Sin base de datos: se prueba fácil.
 */

type ClinicFacts = { address: string | null; city: string | null; phone: string | null };
type ServiceFacts = { name: string; priceCop: number; active: boolean };

/** Datos del consultorio que el doctor no ha registrado. */
export function missingClinicData(clinic: ClinicFacts, services: ServiceFacts[], hoursCount: number): string[] {
  const missing: string[] = [];
  if (!clinic.address?.trim()) missing.push("dirección");
  if (!clinic.phone?.trim()) missing.push("teléfono");
  if (hoursCount === 0) missing.push("horario de atención");
  const active = services.filter((s) => s.active);
  if (!active.length) missing.push("tipos de consulta");
  for (const s of active) if (!s.priceCop) missing.push(`precio de "${s.name}"`);
  return missing;
}

const NAME_RE = /(?:me llamo|mi nombre es|soy)\s+([a-záéíóúñü]+(?:\s+[a-záéíóúñü]+){1,3})/i;
const STOP = new Set(["de", "la", "el", "y", "quiero", "quisiera", "necesito", "para", "una", "un", "con", "paciente", "nuevo", "nueva"]);

/** Nombre completo que el paciente escribió en la conversación ("me llamo…", "soy…"), si lo dio. */
export function nameFromConversation(patientMessages: string[]): string | null {
  for (const text of [...patientMessages].reverse()) {
    const m = NAME_RE.exec(text);
    if (!m) continue;
    const words: string[] = [];
    for (const w of m[1].split(/\s+/)) {
      if (STOP.has(w.toLowerCase())) break;
      words.push(w);
    }
    if (words.length >= 2) return words.map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  }
  return null;
}

/** Bloque "datos ya conocidos del paciente" para el prompt. */
export function knownPatientBlock(patient: { name: string; dataConsentAt: Date | null } | null, nameInChat: string | null): string {
  const lines: string[] = [];
  if (patient) {
    lines.push(`- Nombre completo: ${patient.name} (registrado con este número de WhatsApp)`);
    lines.push(`- Autorización de datos: ${patient.dataConsentAt ? "ya la dio" : "todavía no"}`);
  } else {
    lines.push(nameInChat ? `- Nombre completo: ${nameInChat} (lo escribió en esta conversación)` : "- Nombre completo: todavía no lo ha dado");
    lines.push("- Autorización de datos: todavía no (número nuevo)");
  }
  return lines.join("\n");
}
