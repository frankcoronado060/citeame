# Decisiones de arquitectura de Citéame

Cada decisión dice qué se eligió, por qué y qué la haría cambiar. Fecha de esta versión: 29 nov 2026 (rama `fortalecimiento-base`).

---

## D1. La base de datos es la última barrera contra citas dobles

**Decisión.** Una regla de exclusión de PostgreSQL (`appointments_sin_choques`, migraciones 0015 y 0019) impide guardar dos citas activas que se crucen en el mismo consultorio:

```sql
EXCLUDE USING gist (clinic_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
  WHERE (status IN ('pendiente', 'confirmada') AND NOT sobrecupo)
```

**Solo citas activas.** Una cita completada o a la que el paciente no llegó ya no ocupa el horario (el doctor puede meter a otro paciente en ese espacio). La disponibilidad de la app usa la misma regla.

**Sobrecupo.** Muchos médicos agendan a dos pacientes a la misma hora a propósito. Desde el panel, si ya hay una cita, aparece el aviso "Ya hay una cita a esa hora. ¿Quieres agendarla como sobrecupo?" y la cita se guarda con `sobrecupo = true`, fuera de la regla. Nunca sobre un día bloqueado. La página pública y Ceci nunca crean sobrecupos, y un sobrecupo sigue ocupando el horario para ellas.

**Por qué.** Todas las rutas (panel, página pública, link del paciente, Ceci, lista de espera) ya revisaban la disponibilidad antes de guardar, pero entre "revisar" y "guardar" hay un instante en que dos personas pueden tomar el mismo espacio. La regla lo cierra sin bloqueos manuales ni colas. Cada ruta convierte el rechazo de la base (código `23P01`) en el mensaje normal de "ese horario ya está ocupado".

**Por qué por consultorio y no por profesional.** Hoy cada consultorio es un solo médico: no existe tabla de profesionales ni de salas. Una regla por consultorio es exactamente la regla de negocio actual. **Cuando haya varios profesionales** (ver D4), la regla debe pasar a `professional_id` (y otra aparte por `room_id` si se manejan salas). Si no se cambia, bloquearía citas de profesionales distintos a la misma hora. Está anotado en D4 como paso obligatorio.

**Rangos.** `tstzrange` es `[inicio, fin)`: una cita que empieza justo cuando termina otra sí se permite (probado).

**Reintentos.** Un reintento de la misma reserva (doble clic, red lenta) choca con la cita que acaba de crearse y se rechaza, así que no hay duplicados por reintentos sin necesidad de una llave de idempotencia aparte.

## D2. Registro de auditoría que solo admite agregar filas

**Decisión.** Tabla `audit_events` (migración 0016) con disparadores que impiden `UPDATE`, `DELETE` y `TRUNCATE`, incluso para la app.

**Qué guarda.** Quién (`actor_type`: usuario, paciente, ceci, admin, sistema, y su id), de qué consultorio, qué acción (`cita.crear`, `cita.reprogramar`, `cita.cancelar`, `cita.confirmar`, `cita.estado`, `paciente.crear`, `horario.cambiar`, `bloqueo.*`, `permiso.*`, `cuenta.cambiar_contrasena`, `admin.*`), sobre qué recurso, desde qué módulo, si funcionó y un detalle sin datos sensibles (fechas antes/después, estado). Un filtro (`sanitizeDetail`) descarta cualquier campo con nombre de contraseña, token, código, nota, texto o motivo.

**Sin llave foránea.** A propósito: el registro debe sobrevivir aunque se borre el recurso.

**Respaldo.** Entra en el respaldo completo; la restauración no lo borra (solo agrega lo que falte).

**Pendiente.** Una pantalla para que el propietario o un auditor lo consulte (permiso `auditoria.ver` ya existe). Política de retención (cuánto tiempo se guarda): decisión legal.

## D3. Permisos explícitos por rol, revisados en el servidor

**Decisión.** `src/lib/permissions.ts` define 12 permisos y 8 roles. Ningún rol tiene "todo"; un rol desconocido no puede nada. Los roles que existen hoy en la base se traducen así:

| Base hoy | Rol | Qué puede |
|---|---|---|
| `owner` | propietario | todo lo del consultorio, incluido equipo, números autorizados, pagar el plan, auditoría y exportar |
| `staff` | secretaria | agenda, pacientes, conversaciones y configurar el consultorio (igual que hoy) |

Roles listos para cuando haya organizaciones: administrador, médico, especialista, recepcionista, auditor (solo ver auditoría) y soporte (solo ver agenda, pensado para acceso temporal).

**Aislamiento entre consultorios.** Cada acción toma el consultorio de la sesión (nunca del formulario) y filtra por él. La prueba `tests/aislamiento.test.ts` intenta tocar citas, servicios, preguntas, bloqueos, números, lista de espera y reprogramaciones de otro consultorio con sus ids reales y comprueba que nada cambie. Se verificó que la prueba falla si se quita el filtro.

**RLS de Supabase.** Se dejó como está: RLS encendido en todas las tablas, sin políticas, y Data API apagada. La app entra como dueña de las tablas, así que RLS no la afecta; la API pública no ve nada. Agregar políticas genéricas no sumaría seguridad mientras la app no use la API pública, y podría exponer tablas por error.

## D4. Crecer a organizaciones con varias sedes sin romper lo actual (diseño, no implementado)

**Hoy:** `clinics` = un consultorio de un médico. Todo cuelga de `clinic_id`.

**Propuesta (aditiva, sin duplicar tablas ni mover datos):**

```
organizations (id, nombre, configuración)
   └── clinics  ← se agrega organization_id (nullable). Cada clinic pasa a ser una "sede".
          ├── professionals (id, clinic_id, user_id?, nombre, especialidad, REPS)
          │       └── working_hours ← se agrega professional_id (nullable)
          ├── rooms (id, clinic_id, nombre)          ← salas / recursos compartidos
          └── appointments ← se agregan professional_id y room_id (nullable)
memberships (user_id, organization_id, clinic_id nullable = toda la organización, role)
```

**Pasos en orden, cada uno reversible:**
1. Crear `organizations` y `memberships`; una organización y una membresía por cada consultorio y usuario existentes (el `role` actual se copia). `requireUser` sigue igual.
2. Crear `professionals`; un profesional por consultorio con los datos del doctor. Llenar `appointments.professional_id` y `working_hours.professional_id`.
3. **Cambiar la regla de citas dobles** de `clinic_id` a `professional_id` (y una para `room_id` donde aplique). Probar con dos profesionales a la misma hora antes de publicar.
4. La disponibilidad (`availability.ts`) y Ceci reciben `professional_id` opcional; si el consultorio tiene uno solo, nada cambia para el paciente.
5. Permisos por sede: `can()` pasa a recibir la membresía (rol + sede) en vez del usuario.

**Por qué no ahora.** No hay ningún cliente con varias sedes; construirlo antes sería código sin uso que hay que mantener. El diseño evita las decisiones que lo harían imposible después.

## D5. Topes y medición del consumo de IA

**Decisión.** Antes de llamar al modelo: máximo 30 respuestas por hora por número y 400 al día por consultorio (variables `CITEAME_AI_PHONE_HOURLY_LIMIT` y `CITEAME_AI_DAILY_LIMIT`). Al pasarse, la conversación se pasa al doctor con el mensaje fijo, sin gastar. Cada llamada guarda sus tokens reales en `assistant_events` (sin el texto); el administrador ve llamadas, tokens y costo estimado de los últimos 30 días por consultorio. El precio por millón es configurable (`CITEAME_AI_PRICE_IN_PER_M`, `CITEAME_AI_PRICE_OUT_PER_M`).

## D6. WhatsApp: un mensaje, una respuesta

**Decisión.** El aviso de Meta se acepta solo con firma válida (HMAC SHA-256 con el secreto de la app). El consultorio sale del número que recibió el mensaje, nunca del texto. Un índice único parcial en `messages.external_id` (migración 0017) garantiza que el mismo mensaje se guarde y responda una sola vez, aunque Meta mande dos copias al mismo tiempo (probado).

**Pendiente (requiere credenciales o plantillas de Meta):** registrar estados de entrega/lectura, recordatorios automáticos con plantillas aprobadas, respuesta a audios e imágenes, y reintentos de envío fallido con una cola.

## D7. Migraciones: nunca automáticas en producción

Las migraciones 0015–0019 están en la rama y probadas en PGlite. **No se aplicaron en Supabase.** Para publicarlas: respaldo (`npm run respaldo:produccion`), luego `npm run db:produccion`, y recién después unir la rama a `main`. Antes de migrar, `db:produccion` revisa (solo leyendo) si ya hay citas activas cruzadas en un consultorio: si las hay, se detiene, las lista por id y hora (sin nombres) y no cambia nada. Hoy producción solo tiene datos de prueba.
