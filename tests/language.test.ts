import { describe, expect, it } from "vitest";
import { ceciText, isConsentAcceptance } from "@/lib/assistant/fixed-messages";
import { detectLanguage } from "@/lib/assistant/language";
import { detectUrgency } from "@/lib/assistant/urgency";
import { matchAcceptLanguage } from "@/i18n/config";
import { formatHourShort, formatLongDate, formatTime12 } from "@/lib/time";

describe("Ceci reconoce el idioma del paciente", () => {
  it.each([
    ["Hola, quiero una cita para el jueves", "es"],
    ["Buenas tardes, ¿cuánto vale la consulta?", "es"],
    ["Hi, I would like to book an appointment for tomorrow", "en"],
    ["How much does the visit cost?", "en"],
    ["Bonjour, je voudrais un rendez-vous demain", "fr"],
    ["Combien coûte la consultation s'il vous plaît ?", "fr"],
  ])("%s → %s", (text, lang) => expect(detectLanguage(text)).toBe(lang));

  it.each(["ok", "ACEPTO", "8:30", "👍", "Laura"])("no adivina con mensajes cortos: %s", (text) => expect(detectLanguage(text)).toBeNull());
});

describe("mensajes fijos en tres idiomas", () => {
  it("la autorización pide la palabra de su idioma", () => {
    expect(ceciText("es").consentRequest("Consultorio X", "https://x/privacidad")).toContain("*ACEPTO*");
    expect(ceciText("en").consentRequest("Consultorio X", "https://x/privacidad")).toContain("*ACCEPT*");
    expect(ceciText("fr").consentRequest("Consultorio X", "https://x/privacidad")).toContain("*J'ACCEPTE*");
  });

  it.each(["ACEPTO", "Sí, acepto", "ACCEPT", "I accept", "yes, I accept", "J'ACCEPTE", "j'accepte", "Oui, j'accepte", "accepte"])("acepta: %s", (t) =>
    expect(isConsentAcceptance(t)).toBe(true),
  );
  it.each(["I don't accept", "je n'accepte pas", "accept later"])("no acepta: %s", (t) => expect(isConsentAcceptance(t)).toBe(false));
});

describe("urgencias en inglés y francés", () => {
  it.each(["I have chest pain", "my mom can't breathe", "she passed out", "j'ai une douleur à la poitrine", "je n'arrive pas à respirer", "il a perdu connaissance"])(
    "detecta: %s",
    (t) => expect(detectUrgency(t)).not.toBeNull(),
  );
  it.each(["I'd like an appointment", "Bonjour, un rendez-vous jeudi ?"])("no exagera: %s", (t) => expect(detectUrgency(t)).toBeNull());
});

describe("idioma del navegador y formatos", () => {
  it("elige el idioma por Accept-Language", () => {
    expect(matchAcceptLanguage("fr-CA,fr;q=0.9,en;q=0.8")).toBe("fr");
    expect(matchAcceptLanguage("en-US,en;q=0.9")).toBe("en");
    expect(matchAcceptLanguage("de-DE,de;q=0.9")).toBeNull();
    expect(matchAcceptLanguage("de-DE,es;q=0.5")).toBe("es");
  });

  it("formatea fechas y horas según el idioma (español igual que antes)", () => {
    expect(formatTime12("14:30")).toBe("2:30 p. m.");
    expect(formatTime12("14:30", "en")).toBe("2:30 PM");
    expect(formatTime12("14:30", "fr")).toBe("14:30");
    expect(formatHourShort("08:00", "fr")).toBe("8 h");
    expect(formatLongDate("2026-12-03", "en")).toBe("Thursday, December 3");
    expect(formatLongDate("2026-12-03", "fr")).toBe("jeudi 3 décembre");
  });
});
