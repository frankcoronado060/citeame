# Informe: fortalecimiento de Citéame (29 nov 2026)

Rama: `fortalecimiento-base` (sobre `main` d806dde). Incluye los 3 arreglos que pidió la sesión "Futuro de la startup": solo citas activas en la regla, sobrecupo del doctor, aviso al doctor al llegar al tope de IA y revisión de choques antes de migrar. **No se publicó ni se tocó producción**: no hubo migraciones en Supabase, despliegues, llamadas a Anthropic, Meta o Wompi, ni datos reales.

## 1. Estado inicial (verificado en el repositorio)

- Next.js 16.4.6, React 19.3, TypeScript, Drizzle 0.45, PGlite local / Supabase en producción, Vercel (pdx1).
- 25 tablas, 15 migraciones (0000–0014), 107 pruebas que pasaban, árbol de Git limpio en `main`.
- Aislamiento entre consultorios hecho en la app: cada acción toma el consultorio de la sesión y filtra por él. RLS encendido sin políticas y Data API apagada.
- Todas las rutas revisaban disponibilidad antes de guardar una cita, pero **sin barrera en la base**.
- Webhook de WhatsApp con firma verificada y deduplicación "revisar y luego guardar" (vulnerable a dos copias simultáneas). No conectado a Meta.
- Registro de eventos solo para Ceci (`assistant_events`) y para acciones del administrador (`access_events`). Sin registro general de auditoría.
- Roles: `owner` y `staff`, revisados en el servidor donde corresponde (equipo, números, pagos), igual que en la pantalla.
- Sin topes ni medición del consumo de IA.

## 2. Problemas encontrados

| # | Problema | Gravedad |
|---|---|---|
| P1 | Dos reservas simultáneas podían crear dos citas en el mismo horario (carrera entre revisar y guardar) | Crítica |
| P2 | Reactivar una cita cancelada no revisaba choques: podía dejar dos citas a la misma hora | Media |
| P3 | Sin registro de quién creó, movió o canceló cada cita | Alta |
| P4 | Dos copias simultáneas de un aviso de WhatsApp podían responderse dos veces | Alta (al conectar WhatsApp) |
| P5 | Sin tope de IA: un número insistente podía disparar el costo | Alta |
| P6 | Sin medición real del costo de IA por consultorio | Media |
| P7 | Sin índice para buscar citas por paciente | Baja |
| P8 | `/noexiste` tardó 45 s en la auditoría | No se repitió: hoy 0,4–1,8 s. Las páginas inexistentes devuelven 200 con `noindex` (comportamiento de Next con streaming); sin impacto en buscadores |
| — | No se encontraron consultas sin filtro de consultorio, ni secretos en el código | — |

## 3. Archivos modificados

- **Base:** `src/db/schema.ts`, `src/db/index.ts`, `drizzle/0015`–`0018` y `drizzle/meta/_journal.json`.
- **Acciones:** `src/app/actions/panel.ts`, `public.ts`, `manage.ts`, `admin.ts`, `payments.ts`.
- **Ceci y WhatsApp:** `src/lib/assistant/engine.ts`, `tools.ts`, `doctor.ts`, `src/app/api/whatsapp/route.ts`.
- **Nuevos:** `src/lib/audit.ts`, `permissions.ts`, `whatsapp-inbound.ts`, `assistant/usage.ts`.
- **Otros:** `src/lib/availability.ts`, `backup-json.ts`, la página del consultorio en el panel del administrador y sus textos en es/en/fr.
- **Scripts:** `restaurar-produccion.mjs` y `restaurar-respaldo.mjs`.
- **Pruebas:** `tests/setup.ts`, más 6 archivos nuevos.
- **Documentación:** carpeta `arquitectura/`.

## 4. Mejoras

| Mejora | Prioridad | Beneficio | Riesgo | Complejidad | Estado |
|---|---|---|---|---|---|
| Regla de exclusión contra citas dobles + manejo en las 7 rutas de escritura | Crítica | Imposible guardar dos citas cruzadas, incluso al mismo segundo | La migración falla si ya existen choques (producción hoy no tiene) | Media | ✅ Completada |
| Prueba de aislamiento entre consultorios (8 acciones con ids ajenos) | Crítica | Detecta si alguien quita un filtro (verificado rompiendo uno a propósito) | Ninguno | Baja | ✅ Completada |
| Registro de auditoría solo-agregar (citas, pacientes, horarios, bloqueos, equipo, números, contraseña, admin, Ceci) | Alta | Trazabilidad de quién hizo qué; no se puede alterar | Si falla el registro, la acción sigue y queda en logs | Media | ✅ Completada (falta pantalla) |
| Tabla de permisos de 8 roles con `can()` | Alta | Lista para administrador, médico, recepcionista, auditor, soporte sin reescribir acciones | Ninguno: owner/staff conservan lo que podían | Baja | 🟡 Parcial (la base aún tiene 2 roles) |
| Diseño multiempresa y multisede | Alta | Camino aditivo y reversible documentado (D4) | — | — | 🟡 Diseñado, no construido |
| WhatsApp: un mensaje, una respuesta (índice único + procesador probado) | Alta | Sin respuestas dobles por reintentos de Meta | Ninguno | Baja | ✅ Completada |
| Topes de IA por número y por consultorio | Alta | Gasto acotado; al pasarse, pasa al doctor | Un consultorio muy grande podría tocar el tope (configurable) | Baja | ✅ Completada |
| Medición real de tokens y costo por consultorio, visible para el admin | Alta | Saber cuánto cuesta cada cliente | Precio por defecto = Haiku 5.5; ajustar si cambia el modelo | Baja | ✅ Completada |
| Índices de crecimiento | Media | Consultas por paciente y de consumo rápidas | Ninguno | Baja | ✅ Completada |
| Matriz de cumplimiento y normas verificadas | Estratégica | Saber qué aplica y qué preguntar al abogado | — | — | ✅ Documento |
| Plan de prueba de carga | Estratégica | Listo para ejecutar contra una copia | — | — | ✅ Documento (no ejecutada) |

## 5. Migraciones creadas (no aplicadas en producción)

- `0015_sin_citas_dobles`: extensión `btree_gist` y regla `appointments_sin_choques`.
- `0016_registro_auditoria`: tabla `audit_events`, índices, RLS y disparadores que impiden modificarla, borrarla o vaciarla.
- `0017_whatsapp_sin_duplicados`: índice único parcial en `messages.external_id`.
- `0018_indices_crecimiento`: citas por paciente y eventos de IA por consultorio.
- `0019_sobrecupo_y_choques_activos`: columna `sobrecupo`; la regla solo cuenta citas pendientes o confirmadas que no sean sobrecupo.

`npm run db:produccion` se detiene antes de migrar si ya hay citas activas cruzadas, y las lista.

Todas se aplicaron sin errores sobre la base local de prueba (8 citas existentes) y en cada prueba.

## 6. Pruebas ejecutadas

- **Vitest:** 17 archivos, **126 pruebas, todas pasan** (eran 107; ninguna se quitó ni se desactivó).
- **Nuevas:**
  - citas dobles: choque, borde exacto, canceladas, otro consultorio;
  - concurrencia de WhatsApp: dos copias a la vez, reintento tardío, número desconocido, firma;
  - aislamiento: 8 acciones con ids de otro consultorio;
  - auditoría: filtro de datos sensibles, imposibilidad de modificar, borrar o vaciar, registro de crear y cancelar, intento ajeno anotado como fallido;
  - permisos;
  - topes y consumo de IA.
- Ninguna prueba llama a Anthropic ni a Meta: el modelo y el envío son simulados.
- **TypeScript:** sin errores. **ESLint:** sin errores.

## 7. Build

`next build` de producción: **exitoso**.

## 8. Riesgos que siguen abiertos

1. Llaves de Wompi de prueba en producción (cualquiera activa una cuenta con la tarjeta de prueba).
2. Vercel Hobby no permite uso comercial; Supabase Free sin respaldos automáticos.
3. Sin alertas de errores ni procedimiento de incidentes.
4. Fotos servidas por URL pública no adivinable.
5. Sin borrado por paciente ni plazo de retención.
6. Recordatorios, lista de espera automática y anticipos se anuncian pero no existen.
7. Las migraciones 0015–0018 deben aplicarse en Supabase antes o junto con la publicación de esta rama (el código funciona sin ellas, pero sin la protección).

## 9. Funciones que requieren credenciales

- WhatsApp Cloud API: token, secreto de la app, verify token, número verificado por Meta y **plantillas aprobadas** para recordatorios y confirmaciones.
- Wompi de producción: llaves y URL de eventos.
- Resend: cuenta y dominio para correos.
- Anthropic: la llave ya existe; los créditos se revisan en la consola.

## 10. Funciones que necesitan revisión legal

Texto de autorización (dato sensible), contrato de transmisión doctor ↔ Citéame, contratos con Supabase, Vercel, Anthropic y Meta, límites del asistente de IA (CE SIC 002/2024), retención y borrado, reporte de incidentes, RNBD. Lista completa en [cumplimiento.md](cumplimiento.md).

## 11. No implementado y por qué

| Qué | Por qué |
|---|---|
| Organizaciones, sedes, profesionales, salas | No hay clientes con varias sedes; se dejó el diseño aditivo (D4) para no mantener código sin uso |
| Recordatorios, confirmaciones y estados de entrega por WhatsApp | Requieren plantillas aprobadas y credenciales de Meta |
| Cola de tareas | Hoy no hace falta: el procesamiento es idempotente y Meta reintenta. Se necesitará con los recordatorios (Vercel Cron) |
| Pantalla del registro de auditoría | Primero se aseguró que el registro exista y sea inalterable |
| API pública versionada e interoperabilidad (FHIR) | Estratégico; con riesgos críticos abiertos no se debía empezar. El documento de normas dice qué preparar |
| Cifrado de notas en reposo | Requiere decidir la gestión de llaves; anotado en cumplimiento |
| Prueba de carga | Debe correr contra una copia de la base, no contra producción |

## 12. Próxima fase recomendada

1. **Publicar esta rama:** respaldo → `npm run db:produccion` → unir a `main`.
2. **Antes del primer cliente pagando:** llaves de Wompi de producción, Vercel Pro, Supabase Pro, alertas de errores.
3. **Producto:** conectar WhatsApp con recordatorios y confirmaciones (plantillas + Vercel Cron), la promesa principal de la página.
4. **Seguridad y cumplimiento:**
   - pantalla de auditoría para el propietario;
   - borrado y exportación por paciente;
   - fotos con URL firmada;
   - reunión con el abogado.
5. **Después, y solo con un cliente que lo pida:** varias sedes según D4.
