import { describe, expect, it } from "vitest";
import { knownPatientBlock, missingClinicData, nameFromConversation } from "@/lib/assistant/prompt-facts";
import { buildSystemPrompt } from "@/lib/assistant/engine";
import type { Clinic, Patient, Service } from "@/db/schema";

const NOW = new Date("2026-11-30T15:00:00Z");
const clinicBase = {
  name: "Consultorio Pérez",
  doctorName: "Dra. Ana Pérez",
  specialty: "Dermatología",
  assistantName: "Ceci",
  assistantNotes: "",
  timezone: "America/Bogota",
  address: "",
  city: "Medellín",
  phone: "",
} as unknown as Clinic;
const service = { id: "s1", name: "Primera vez", durationMin: 30, priceCop: 0, active: true } as unknown as Service;
const hours = [{ weekday: 1, start: "08:00", end: "12:00" }];

describe("Ceci no adivina datos que faltan del consultorio", () => {
  it("detecta dirección, teléfono y precio sin registrar", () => {
    expect(missingClinicData(clinicBase, [service], 1)).toEqual(["dirección", "teléfono", 'precio de "Primera vez"']);
  });

  it("no marca nada cuando el perfil está completo", () => {
    const full = { ...clinicBase, address: "Cra 43A #1-50", phone: "6045551234" };
    expect(missingClinicData(full, [{ ...service, priceCop: 150000 }], 1)).toEqual([]);
  });

  it("el prompt lista los faltantes y prohíbe prometer avisar después", () => {
    const prompt = buildSystemPrompt(clinicBase, [service], hours, [], null, NOW);
    expect(prompt).toContain('Datos que el consultorio no ha registrado: dirección, teléfono, precio de "Primera vez"');
    expect(prompt).toContain("Dirección: NO registrada");
    expect(prompt).toContain("precio NO registrado");
    expect(prompt).toMatch(/nunca prometes conseguirlos o avisar después/);
  });
});

describe("Ceci no vuelve a pedir datos que ya tiene", () => {
  it("toma el nombre que el paciente escribió en la conversación", () => {
    expect(nameFromConversation(["Hola", "Me llamo pedro gómez ruiz, el martes en la mañana"])).toBe("Pedro Gómez Ruiz");
    expect(nameFromConversation(["Hola, soy Laura Méndez Ríos, quiero una cita"])).toBe("Laura Méndez Ríos");
    expect(nameFromConversation(["Soy paciente nuevo", "quiero una cita"])).toBeNull();
    expect(nameFromConversation(["Hola, soy Laura"])).toBeNull();
  });

  it("usa el nombre registrado con el número de WhatsApp", () => {
    const patient = { name: "Carlos Ruiz", dataConsentAt: new Date() } as unknown as Patient;
    expect(knownPatientBlock(patient, null)).toContain("Nombre completo: Carlos Ruiz (registrado");
    const prompt = buildSystemPrompt(clinicBase, [service], hours, [], patient, NOW);
    expect(prompt).toContain("## Datos ya conocidos del paciente");
    expect(prompt).toContain("Carlos Ruiz");
    expect(prompt).toContain("No vuelvas a pedir lo que ya sabes");
  });

  it("pasa al prompt el nombre dado en el chat cuando el número es nuevo", () => {
    const prompt = buildSystemPrompt(clinicBase, [service], hours, [], null, NOW, ["Me llamo Pedro Gómez Ruiz"]);
    expect(prompt).toContain("Nombre completo: Pedro Gómez Ruiz (lo escribió en esta conversación)");
  });
});
