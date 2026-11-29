/**
 * Permisos por rol. Todo se revisa en el servidor; la pantalla solo esconde botones.
 *
 * Hoy la base tiene dos roles de usuario: "owner" (doctor dueño) y "staff" (secretaria).
 * La tabla ya trae los roles que vendrán con organizaciones de varias sedes, para que
 * agregarlos sea poner filas aquí y no reescribir cada acción. Ningún rol tiene "todo":
 * cada permiso se concede explícitamente.
 */
export const PERMISSIONS = [
  "agenda.ver",
  "agenda.gestionar", // crear, mover, cancelar citas
  "pacientes.ver",
  "pacientes.gestionar",
  "conversaciones.ver",
  "conversaciones.responder",
  "consultorio.configurar", // datos, horario, servicios, página, asistente
  "equipo.gestionar", // agregar o quitar usuarios
  "numeros.gestionar", // números autorizados para hablar con Ceci como doctor
  "plan.pagar",
  "auditoria.ver",
  "datos.exportar",
  "calendario.gestionar", // link de la agenda para Google Calendar, iPhone u Outlook
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = [
  "propietario", // dueño de la organización (hoy: owner)
  "administrador", // administra la organización sin ser dueño
  "medico",
  "especialista",
  "secretaria", // hoy: staff
  "recepcionista",
  "auditor", // solo lectura del registro de auditoría
  "soporte", // personal de Citéame con acceso mínimo y temporal
] as const;
export type Role = (typeof ROLES)[number];

const ALL_CLINICAL_OPS: Permission[] = ["agenda.ver", "agenda.gestionar", "pacientes.ver", "pacientes.gestionar", "conversaciones.ver", "conversaciones.responder"];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  propietario: [...ALL_CLINICAL_OPS, "consultorio.configurar", "equipo.gestionar", "numeros.gestionar", "plan.pagar", "auditoria.ver", "datos.exportar", "calendario.gestionar"],
  administrador: [...ALL_CLINICAL_OPS, "consultorio.configurar", "equipo.gestionar", "numeros.gestionar", "auditoria.ver", "calendario.gestionar"],
  medico: [...ALL_CLINICAL_OPS],
  especialista: [...ALL_CLINICAL_OPS],
  // Igual que la secretaria de hoy: maneja agenda, pacientes, conversaciones y la configuración del consultorio.
  secretaria: [...ALL_CLINICAL_OPS, "consultorio.configurar"],
  recepcionista: ["agenda.ver", "agenda.gestionar", "pacientes.ver", "conversaciones.ver", "conversaciones.responder"],
  auditor: ["auditoria.ver"],
  soporte: ["agenda.ver"],
};

/** Rol guardado hoy en la base → rol de la tabla de permisos. */
export function roleOf(dbRole: string): Role | null {
  if (dbRole === "owner") return "propietario";
  if (dbRole === "staff") return "secretaria";
  return (ROLES as readonly string[]).includes(dbRole) ? (dbRole as Role) : null;
}

/** ¿Este usuario puede hacer esto? Un rol desconocido no puede nada. */
export function can(user: { role: string }, permission: Permission): boolean {
  const role = roleOf(user.role);
  return role ? ROLE_PERMISSIONS[role].includes(permission) : false;
}
