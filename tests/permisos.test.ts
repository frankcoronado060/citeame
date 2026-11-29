import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLES, ROLE_PERMISSIONS, can, roleOf } from "@/lib/permissions";

describe("permisos por rol", () => {
  it("los roles de hoy conservan lo que ya podían hacer", () => {
    expect(roleOf("owner")).toBe("propietario");
    expect(roleOf("staff")).toBe("secretaria");
    for (const p of ["equipo.gestionar", "numeros.gestionar", "plan.pagar"] as const) {
      expect(can({ role: "owner" }, p)).toBe(true);
      expect(can({ role: "staff" }, p)).toBe(false);
    }
    expect(can({ role: "staff" }, "agenda.gestionar")).toBe(true);
    expect(can({ role: "staff" }, "consultorio.configurar")).toBe(true);
  });

  it("ningún rol tiene todos los permisos salvo el propietario, y un rol desconocido no tiene ninguno", () => {
    for (const role of ROLES) {
      if (role === "propietario") continue;
      expect(ROLE_PERMISSIONS[role].length).toBeLessThan(PERMISSIONS.length);
    }
    for (const p of PERMISSIONS) expect(can({ role: "inventado" }, p)).toBe(false);
  });

  it("auditor y soporte no pueden cambiar nada", () => {
    for (const role of ["auditor", "soporte"] as const) {
      for (const p of ROLE_PERMISSIONS[role]) expect(p.endsWith(".ver")).toBe(true);
    }
  });
});
