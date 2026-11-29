import { describe, expect, it } from "vitest";
import { isConsentAcceptance } from "@/lib/assistant/fixed-messages";
import { detectUrgency } from "@/lib/assistant/urgency";
import { normalizePhone, slugify } from "@/lib/format";

describe("detección de urgencias (antes de la IA)", () => {
  it.each([
    "Tengo dolor en el pecho",
    "mi mamá no puede respirar bien",
    "estoy sangrando mucho",
    "se desmayó mi papá",
    "quiero hacerme daño",
    "ESTOY EMBARAZADA Y ESTOY SANGRANDO",
    "es URGENTE",
    "me tomé muchas pastillas",
  ])("detecta: %s", (text) => {
    expect(detectUrgency(text)).not.toBeNull();
  });

  it.each(["Hola, quiero una cita", "¿Cuánto vale la consulta?", "Necesito cambiar mi cita del jueves", "me salió un lunar que pica"])(
    "no exagera con: %s",
    (text) => {
      expect(detectUrgency(text)).toBeNull();
    },
  );
});

describe("autorización de datos por WhatsApp", () => {
  it.each(["ACEPTO", "acepto", "Acepto.", "Sí, acepto", "si acepto!"])("acepta: %s", (t) => expect(isConsentAcceptance(t)).toBe(true));
  it.each(["no acepto", "acepto pero mañana", "ok", "dale"])("no cuenta como aceptación: %s", (t) => expect(isConsentAcceptance(t)).toBe(false));
});

describe("formatos", () => {
  it("normaliza celulares colombianos", () => {
    expect(normalizePhone("300 123 4567")).toBe("573001234567");
    expect(normalizePhone("+57 300-123-4567")).toBe("573001234567");
  });

  it("arma links sin tildes ni espacios", () => {
    expect(slugify("Dra. Ana María Pérez")).toBe("dra-ana-maria-perez");
  });
});
