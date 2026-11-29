import { describe, expect, it } from "vitest";
import { clearFailures, consumeRecoveryCode, lockedMinutes, newRecoveryCodes, newTotpSecret, recordFailure, verifyTotp } from "@/lib/security";

// Secreto del RFC 6238 ("12345678901234567890" en base32) y sus códigos oficiales (SHA-1, 6 dígitos).
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("verificación en dos pasos (TOTP)", () => {
  it("coincide con los vectores oficiales del RFC 6238", () => {
    expect(verifyTotp(RFC_SECRET, "287082", 59_000)).toBe(true);
    expect(verifyTotp(RFC_SECRET, "081804", 1_111_111_109_000)).toBe(true);
    expect(verifyTotp(RFC_SECRET, "005924", 1_234_567_890_000)).toBe(true);
  });

  it("rechaza códigos equivocados, viejos o mal escritos", () => {
    expect(verifyTotp(RFC_SECRET, "287083", 59_000)).toBe(false);
    expect(verifyTotp(RFC_SECRET, "287082", 59_000 + 5 * 60_000)).toBe(false); // 5 minutos después
    expect(verifyTotp(RFC_SECRET, "abc", 59_000)).toBe(false);
  });

  it("genera secretos distintos en base32", () => {
    const a = newTotpSecret();
    expect(a).toMatch(/^[A-Z2-7]{32}$/);
    expect(newTotpSecret()).not.toBe(a);
  });
});

describe("códigos de recuperación", () => {
  it("cada código sirve una sola vez", async () => {
    const { codes, hashes } = await newRecoveryCodes();
    expect(codes).toHaveLength(10);
    const remaining = await consumeRecoveryCode(JSON.stringify(hashes), codes[3].toLowerCase());
    expect(remaining).toHaveLength(9);
    expect(await consumeRecoveryCode(JSON.stringify(remaining), codes[3])).toBeNull();
    expect(await consumeRecoveryCode(JSON.stringify(remaining), "XXXXX-XXXXX")).toBeNull();
  });
});

describe("bloqueo por intentos fallidos", () => {
  it("bloquea después de 5 intentos y se libera al acertar", async () => {
    const key = `doctor:prueba-${Date.now()}@citeame.test`;
    for (let i = 0; i < 4; i++) await recordFailure(key);
    expect(await lockedMinutes(key)).toBeNull();
    await recordFailure(key);
    expect(await lockedMinutes(key)).toBe(15);
    await clearFailures(key);
    expect(await lockedMinutes(key)).toBeNull();
  });

  it("el bloqueo vence solo", async () => {
    const key = `admin:prueba-${Date.now()}@citeame.test`;
    const t0 = new Date("2026-11-28T12:00:00Z");
    for (let i = 0; i < 5; i++) await recordFailure(key, t0);
    expect(await lockedMinutes(key, new Date(t0.getTime() + 10 * 60_000))).toBe(5);
    expect(await lockedMinutes(key, new Date(t0.getTime() + 16 * 60_000))).toBeNull();
  });
});
