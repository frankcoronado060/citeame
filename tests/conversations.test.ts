import { describe, expect, it } from "vitest";
import { getDb, schema } from "@/db";
import { listConversations } from "@/lib/queries";
import { createClinic } from "./helpers";

describe("bandeja de conversaciones", () => {
  it("muestra las de pacientes y oculta las del doctor con su asistente", async () => {
    const { clinic } = await createClinic();
    const db = await getDb();
    await db.insert(schema.clinicContacts).values({ clinicId: clinic.id, name: "Dra.", phone: "573009998877", role: "doctor" });
    await db.insert(schema.conversations).values([
      { clinicId: clinic.id, phone: "573001112233" },
      { clinicId: clinic.id, phone: "573009998877" },
    ]);
    const list = await listConversations(clinic.id);
    expect(list.map((c) => c.phone)).toEqual(["573001112233"]);
  });
});
