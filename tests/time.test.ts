import { describe, expect, it } from "vitest";
import { addDays, formatHourShort, formatTime12, localDateStr, localTimeStr, mondayOf, weekdayOf, zonedToUtc } from "@/lib/time";

const BOG = "America/Bogota";

describe("fechas en la zona del consultorio", () => {
  it("convierte hora de Bogotá a UTC (UTC-5, sin horario de verano)", () => {
    expect(zonedToUtc("2026-12-03", "14:30", BOG).toISOString()).toBe("2026-12-03T19:30:00.000Z");
    expect(zonedToUtc("2026-12-31", "23:00", BOG).toISOString()).toBe("2027-01-01T04:00:00.000Z");
  });

  it("ida y vuelta: UTC → fecha y hora local", () => {
    const d = zonedToUtc("2026-07-15", "08:15", BOG);
    expect(localDateStr(d, BOG)).toBe("2026-07-15");
    expect(localTimeStr(d, BOG)).toBe("08:15");
  });

  it("maneja zonas con cambio de horario (Madrid)", () => {
    expect(zonedToUtc("2026-01-15", "10:00", "Europe/Madrid").toISOString()).toBe("2026-01-15T09:00:00.000Z");
    expect(zonedToUtc("2026-07-15", "10:00", "Europe/Madrid").toISOString()).toBe("2026-07-15T08:00:00.000Z");
  });

  it("suma días cruzando meses y años", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("día de la semana y lunes de la semana", () => {
    expect(weekdayOf("2026-11-29")).toBe(0); // domingo
    expect(mondayOf("2026-11-29")).toBe("2026-11-23");
    expect(mondayOf("2026-11-30")).toBe("2026-11-30");
  });

  it("formatos de hora en español", () => {
    expect(formatTime12("14:00")).toBe("2:00 p. m.");
    expect(formatTime12("00:30")).toBe("12:30 a. m.");
    expect(formatHourShort("12:00")).toBe("12 p. m.");
    expect(formatHourShort("08:30")).toBe("8:30 a. m.");
  });
});
