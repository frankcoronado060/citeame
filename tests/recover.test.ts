import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb, schema } from "@/db";
import { consumeReset, createResetToken, findValidReset } from "@/lib/password-reset";
import { takeRateLimit } from "@/lib/rate-limit";
import { daysLeft, shouldShowRenewal } from "@/lib/renewal";
import { shortName } from "@/lib/push";
import { createClinic } from "./helpers";

async function createUser() {
  const { clinic } = await createClinic();
  const db = await getDb();
  const [user] = await db
    .insert(schema.users)
    .values({ clinicId: clinic.id, name: "Dra. Prueba", email: `p${Math.random().toString(36).slice(2)}@citeame.test`, passwordHash: "viejo" })
    .returning();
  return user;
}

describe("recuperar contraseña", () => {
  it("el link sirve una sola vez, cambia la clave y cierra las otras sesiones", async () => {
    const user = await createUser();
    const token = await createResetToken(user.id);
    expect(await findValidReset(token)).not.toBeNull();
    expect(await consumeReset(token, "nuevo-hash")).toBe(true);
    expect(await consumeReset(token, "otro-hash")).toBe(false);
    const db = await getDb();
    const [after] = await db.select().from(schema.users).where(eq(schema.users.id, user.id));
    expect(after.passwordHash).toBe("nuevo-hash");
    expect(after.sessionVersion).toBe(user.sessionVersion + 1);
  });

  it("un link vencido o inventado no sirve", async () => {
    const user = await createUser();
    const past = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const token = await createResetToken(user.id, past);
    expect(await findValidReset(token)).toBeNull();
    expect(await consumeReset(token, "x")).toBe(false);
    expect(await findValidReset("no-existe-este-token-1234567890")).toBeNull();
  });

  it("al usar un link, los otros pendientes dejan de servir", async () => {
    const user = await createUser();
    const a = await createResetToken(user.id);
    const b = await createResetToken(user.id);
    expect(await consumeReset(a, "h1")).toBe(true);
    expect(await findValidReset(b)).toBeNull();
  });
});

describe("límites y avisos", () => {
  it("el límite deja pasar hasta el máximo por ventana", async () => {
    const key = `prueba:${Math.random()}`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await takeRateLimit(key, 3, 60_000));
    expect(results).toEqual([true, true, true, false]);
  });

  it("calcula los días que le quedan al plan y cuándo avisar", () => {
    const now = new Date("2026-11-29T12:00:00Z");
    expect(daysLeft(new Date("2026-12-04T12:00:00Z"), now)).toBe(5);
    expect(shouldShowRenewal(new Date("2026-12-04T12:00:00Z"), now)).toBe(true);
    expect(shouldShowRenewal(new Date("2026-12-29T12:00:00Z"), now)).toBe(false);
    expect(daysLeft(null, now)).toBeNull();
  });

  it("la notificación muestra solo el nombre y la inicial del paciente", () => {
    expect(shortName("Laura Gómez Ruiz")).toBe("Laura G.");
    expect(shortName("Pedro")).toBe("Pedro");
  });
});
