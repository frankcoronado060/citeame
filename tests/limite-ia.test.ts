import { describe, expect, it, vi } from "vitest";

// Topes bajos para la prueba; el motor los lee al cargarse.
process.env.CITEAME_AI_PHONE_HOURLY_LIMIT = "2";
process.env.CITEAME_AI_DAILY_LIMIT = "3";
process.env.ANTHROPIC_API_KEY = "llave-falsa-de-prueba";

// Modelo simulado: nunca se llama a la API real.
const create = vi.fn(async () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "Con gusto le ayudo." }], usage: { input_tokens: 5000, output_tokens: 400 } }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    beta = { messages: { create } };
  },
}));

const notifyClinic = vi.fn(async () => {});
vi.mock("@/lib/push", () => ({ notifyClinic, shortName: (n: string) => n }));

const { handleIncomingMessage } = await import("@/lib/assistant/engine");
const { createClinic } = await import("./helpers");
const { aiUsageForClinic } = await import("@/lib/assistant/usage");

describe("topes de uso de la IA", () => {
  it("un mismo número no pasa del tope por hora y el consultorio no pasa del tope diario", async () => {
    const { clinic } = await createClinic({ accessStatus: "activa", paidUntil: new Date(Date.now() + 30 * 86_400_000) });
    const send = (phone: string) => handleIncomingMessage({ clinicId: clinic.id, phone, text: "Hola, quiero información" });

    await send("3001110001");
    await send("3001110001");
    expect(create).toHaveBeenCalledTimes(2);
    const third = await send("3001110001");
    expect(create).toHaveBeenCalledTimes(2); // no llamó al modelo
    expect(third.status).toBe("pasada_a_doctor");
    expect(third.replies).toHaveLength(1);
    // Al doctor le llega el aviso del pase, una sola vez por conversación.
    expect(notifyClinic).toHaveBeenCalledTimes(1);
    expect(notifyClinic).toHaveBeenCalledWith(clinic.id, expect.objectContaining({ tag: `pase-${third.conversationId}` }));
    await send("3001110001");
    expect(notifyClinic).toHaveBeenCalledTimes(1);

    await send("3002220002"); // otro número: tercera respuesta del día
    expect(create).toHaveBeenCalledTimes(3);
    const overDay = await send("3003330003");
    expect(create).toHaveBeenCalledTimes(3);
    expect(overDay.status).toBe("pasada_a_doctor");

    // Consumo real medido: 3 llamadas de 5.000 tokens de entrada y 400 de salida.
    const usage = await aiUsageForClinic(clinic.id, new Date(Date.now() - 60_000));
    expect(usage.calls).toBe(3);
    expect(usage.tokensIn).toBe(15_000);
    expect(usage.tokensOut).toBe(1_200);
    expect(usage.costUsd).toBeCloseTo((15_000 * 0.1 + 1_200 * 0.5) / 1_000_000, 8);
  });
});
