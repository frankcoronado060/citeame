# Matriz de cumplimiento técnico y legal (Colombia)

**Esto no es una certificación ni asesoría legal.** Dice qué existe técnicamente, qué falta y qué debe revisar un abogado especializado en datos personales y salud. Que exista una función técnica no significa que Citéame cumpla una norma. Detalle de las normas y sus fuentes oficiales: [normas-e-interoperabilidad.md](normas-e-interoperabilidad.md).

Estados: ✅ existe y está probado · 🟡 parcial · ⛔ no existe · ⚖️ necesita abogado

| Tema | Norma de referencia | Qué hay hoy en Citéame | Estado | Qué falta |
|---|---|---|---|---|
| Autorización del paciente | Ley 1581 art. 9; Decreto 1074 (2.2.2.25.2.x) | Autorización con fecha, fuente (página, WhatsApp, panel) y versión del texto; Ceci no agenda sin ella | ✅ técnico · ⚖️ | Que un abogado valide el texto, sobre todo para dato sensible |
| Dato sensible de salud | Ley 1581 arts. 5 y 6 | El motivo es opcional y es texto libre; la IA no da consejo médico; urgencias pasan al doctor sin IA | 🟡 · ⚖️ | Informar que responder datos sensibles es facultativo; cifrar notas y motivos en reposo |
| Roles responsable / encargado | Decreto 1074 (2.2.2.25.5.x) | El doctor es responsable de sus pacientes; Citéame es encargado | ⚖️ | **Contrato de transmisión** con cada doctor, firmado al registrarse |
| Transmisión internacional | Ley 1581 art. 26; CE SIC 005/2017 | Datos en EE. UU. (Supabase, Vercel, Anthropic, Meta), país listado como adecuado | ⚖️ | Contratos de encargo/DPA con cada proveedor; informarlo en la política |
| IA y datos personales | CE SIC 002/2024 | Ceci con reglas fijas, sin decisiones médicas, todo registrado; topes de uso | 🟡 · ⚖️ | Evaluación de impacto de privacidad del asistente |
| Minimización | Ley 1581 art. 4 (principio de finalidad) | Se pide nombre, celular y autorización; correo y notas son opcionales | ✅ | Revisar si el motivo de cita es necesario |
| Acceso del personal | Ley 1581 (seguridad) | Permisos por rol revisados en el servidor; aislamiento entre consultorios probado; el admin de Citéame ve métricas, no pacientes | ✅ | Pantalla de registro de accesos para el propietario |
| Trazabilidad | Ley 1581 (responsabilidad demostrada) | Registro de auditoría que no se puede modificar ni borrar | ✅ (nuevo) | Pantalla de consulta; retención definida |
| Exportación (derecho de acceso) | Ley 1581 art. 8 | El doctor descarga sus datos | 🟡 | Exportar los datos de **un** paciente cuando él los pida |
| Supresión y retención | Ley 1581 arts. 8 y 15 | No hay borrado por paciente ni plazo de retención | ⛔ · ⚖️ | Definir plazos (decisión legal) y construir el borrado/anonimización |
| Seguridad de sesiones | — | Contraseñas bcrypt, bloqueo tras 5 intentos, sesiones que se invalidan al cambiar contraseña, 2FA del admin | ✅ | 2FA opcional para doctores |
| Calendario externo (Google, Apple, Microsoft) | Ley 1581 (transmisión a terceros) | Link privado de solo lectura; por defecto sin nombre del paciente, nunca notas ni motivos; el doctor lo puede cambiar o apagar; queda en la auditoría | ✅ · ⚖️ | Si el doctor activa los nombres, esos datos pasan a Google, Apple o Microsoft: debe constar en la autorización |
| Archivos (fotos) | Ley 1581 (seguridad) | Fotos de pacientes solo con autorización escrita confirmada; URL no adivinable pero pública | 🟡 | Servir fotos con permiso (URL firmada) |
| Incidentes de seguridad | Ley 1581; Circular Única SIC (reporte de incidentes) | No hay procedimiento escrito ni alertas | ⛔ · ⚖️ | Procedimiento de respuesta y reporte a la SIC; alertas de errores |
| Copias de seguridad | — | Respaldo completo manual probado; Supabase Free sin respaldos automáticos | 🟡 | Supabase Pro o tarea automática diaria |
| RNBD | Decreto 090/2018 | Probablemente no obligado hoy | ⚖️ | Confirmar con el abogado según la forma de la empresa |
| Historia clínica | Ley 2015/2020; Res. 866/2021 | **No es historia clínica**: no registra diagnósticos, evolución ni recetas | ✅ por diseño | Mantener esa frontera (ver abajo) |
| RDA | Res. 1888/2025 y 1799/2026 | No aplica: obliga al prestador, no a la agenda | — | Solo si un día Citéame registra atenciones |
| RIPS / factura electrónica en salud | Res. 948/2026 | No aplica a una agenda | — | La suscripción se factura con factura electrónica DIAN común |
| Habilitación | Res. 3100/2019 y modificaciones (vigente; la 1732/2026 fue revocada por la 2080/2026) | Obliga al médico, no a Citéame | — | No afirmar nunca que Citéame está "habilitado" o "certificado" |

## La frontera con la historia clínica

Para que la agenda no se convierta por accidente en historia clínica:
- Ningún campo de diagnóstico, evolución, examen, fórmula u orden.
- El motivo de cita queda como texto libre administrativo, sin codificar en CIE-10.
- Ceci no da consejo médico ni toma decisiones clínicas (reglas en el prompt, urgencias por reglas antes de la IA).
- Cualquier función nueva que toque datos clínicos pasa primero por análisis técnico, jurídico y de habilitación.

## Lista para el abogado

1. Texto de la autorización del paciente (dato sensible, por WhatsApp y por página).
2. Contrato de transmisión doctor ↔ Citéame y contratos con Supabase, Vercel, Anthropic y Meta.
3. Rol de Anthropic y Meta (¿subencargados?) y la transmisión a EE. UU.
4. Límites del asistente de IA frente a la CE SIC 002/2024.
5. Plazos de retención y borrado; qué pasa con los datos si el doctor cancela.
6. Procedimiento de incidentes y reporte a la SIC.
7. Si aplica el RNBD.
8. Antes de vender en Francia (GDPR) o EE. UU. (HIPAA): revisión aparte.
