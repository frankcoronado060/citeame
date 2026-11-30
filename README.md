# Citéame

Agenda en línea, recordatorios por WhatsApp y recepcionista con IA para médicos independientes en Colombia.
Estrategia y fases: [docs/estrategia.md](docs/estrategia.md).

## Correrlo en tu computador

```powershell
npm install
npm run dev -- -p 3100
```

Abre http://localhost:3100. La primera vez crea la base de datos local en `.data/` (Postgres que corre dentro de Node con PGlite; no hay que instalar nada).

`.env.local` necesita `SESSION_SECRET` (ya está creado). Para producción se agrega `DATABASE_URL` de Supabase u otro Postgres: el mismo esquema y las mismas migraciones funcionan allá.

### Cuentas de prueba (solo local)
- Doctor: `demo@citeame.test` / `demo12345` · página pública http://localhost:3100/dra-ana-perez
- Administrador: `admin@citeame.test` / `admin-prueba-2026` en http://localhost:3100/admin (tiene la verificación en dos pasos activa; para pruebas locales usa los códigos de recuperación o desactívala desde Seguridad)

## Acceso, pagos y administración
- Al registrarse, el consultorio queda **pendiente**: puede entrar, pero solo ve `/activar`. Su página no recibe reservas y la asistente no responde.
- Se activa de dos formas: el administrador lo activa desde `/admin/consultorios/[id]`, o el doctor escribe un **código de acceso** (`/admin/codigos`) al registrarse o en `/activar`.
- **Pago en línea con Wompi:** en `/activar` el doctor elige plan (Pro 130.000, Consultorio 210.000) y 1, 3, 6 o 12 meses, y paga en el checkout de Wompi (tarjeta, PSE, Nequi, Bancolombia). Cuando Wompi aprueba, la cuenta se activa o se extiende sola, una sola vez aunque Wompi repita el aviso. Se confirma por dos vías: el aviso del servidor (`/api/wompi`, con firma verificada) y la página `/activar/resultado`, que consulta la transacción con la llave privada. Si el monto no coincide, no se activa nada. Una cuenta suspendida recibe los meses pero sigue suspendida. Los pagos se ven en `/admin/pagos`.
  - Para conectarlo: crear la cuenta en Wompi, copiar las 4 llaves de prueba (Desarrolladores) en `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET` y `WOMPI_EVENTS_SECRET` de `.env.local`, y poner la URL de eventos `https://TU-DOMINIO/api/wompi` en el panel de Wompi. En prueba: tarjeta `4242 4242 4242 4242` = aprobada, Nequi `3991111111` = aprobado. Al lanzar, cambiar a las llaves de producción.
  - Sin llaves, `/activar` muestra solo el código de acceso y el botón de WhatsApp, como antes.
  - En el computador (`APP_URL` sin https) Wompi bloquea la dirección de regreso a localhost, así que se omite: después de pagar, abrir `/activar/resultado?id=<número de transacción que muestra Wompi>`. Publicada con https, Wompi devuelve al doctor solo. Probado el 29 nov 2026 con llaves de prueba: pago aprobado con tarjeta 4242 y cuenta activada sola.
- Si el pago vence (`paid_until`), la cuenta se bloquea sola. Los datos se conservan y el doctor puede descargarlos.
- **Crear un administrador:** abre `/admin/configurar?token=<ADMIN_SETUP_TOKEN de .env.local>`. Crea al menos dos (uno de respaldo) y activa la verificación en dos pasos en `/admin/seguridad`.
- El administrador ve métricas y configuración de cada consultorio, nunca nombres de pacientes ni conversaciones (Ley 1581).

## Seguridad y respaldos
- Bloqueo de 15 minutos tras 5 intentos fallidos de inicio de sesión (doctores y administradores).
- Verificación en dos pasos (TOTP) con 10 códigos de recuperación para administradores.
- Cambiar la contraseña cierra las demás sesiones (`session_version`).
- Cabeceras de seguridad en `next.config.ts`.
- **Respaldos (modo local):** uno antes de cada actualización de la base y uno diario, en `.data/respaldos/` (se guardan los últimos 30). También se crean y descargan en `/admin/respaldos`. Guarda copias fuera del computador.
- **Restaurar:** con el servidor apagado, `node scripts/restaurar-respaldo.mjs .data/respaldos/<archivo>.tar.gz`. La base actual se mueve a un lado, no se borra.
- En producción con Supabase, los respaldos los hace Supabase: activa respaldos diarios y PITR.
- Cada doctor descarga sus pacientes y citas en CSV desde Ajustes → Cuenta y datos.

## Qué hay en la Fase 1
| Ruta | Qué es |
|---|---|
| `/` | Página de inicio de Citéame |
| `/registro`, `/ingresar` | Cuenta del consultorio (crea horario y tipos de consulta iniciales) |
| `/panel` | Hoy: citas del día, por confirmar, inasistencias, de dónde llegan los pacientes |
| `/panel/agenda` | Semana, estados de cita (confirmar, atendida, no asistió, cancelar) y nueva cita |
| `/panel/pacientes` | Lista, búsqueda y alta de pacientes (solo datos de contacto, sin historia clínica) |
| `/panel/pagina` | Link, frase, bio, foto y redes de la página pública |
| `/panel/ajustes` | Consultorio, horario, tipos de consulta, días bloqueados, asistente IA y preguntas frecuentes |
| `/[slug]` | Página pública del doctor con reserva en 4 pasos, sin cuenta, con consentimiento Ley 1581 |
| `/cita/[link]` | Link privado del paciente para ver, confirmar, cambiar o cancelar su cita |
| `/panel/espera` | Lista de espera y "plata recuperada" |
| `/precios`, `/privacidad`, `/terminos` | Precios y textos legales (revisar con abogado antes de lanzar) |
| `/admin` | Panel del equipo de Citéame: consultorios, códigos, respaldos, seguridad |
| `/panel/pagina/galeria` | Procedimientos (nombre, duración, precio desde, explicación), fotos y videos del doctor |
| `/buscar` | Buscador público de profesionales. **Apagado** (responde 404, sin enlaces ni indexación) hasta poner `CITEAME_DIRECTORY=on` |
| `/media/[id]` | Sirve las fotos subidas |

**Galería:** las fotos se reducen a 1600 px en el navegador y se guardan en la base de datos (máx. 2,5 MB c/u, 60 por consultorio). Si aparece un paciente, el doctor debe confirmar que tiene su autorización por escrito. Los videos van por link (YouTube, TikTok, Instagram, Vimeo). Al crecer, mover las fotos a un almacenamiento de archivos (Supabase Storage o similar) y permitir subir video directo. Cuando se encienda el buscador, solo aparecen consultorios activos, al día y con la página publicada.

## Fase 2: recepcionista IA
- `/panel/conversaciones`: bandeja (urgentes primero), tomar conversación, devolver a la IA, responder como consultorio y registro de lo que hizo la asistente.
- `/panel/conversaciones/simulador`: un WhatsApp de prueba que usa el mismo motor que el real.
- `src/lib/assistant/`: motor (`engine.ts`), herramientas validadas (`tools.ts`), detección de urgencias antes del modelo (`urgency.ts`) y mensajes fijos (`fixed-messages.ts`).
- `src/app/api/whatsapp/route.ts`: webhook de WhatsApp Cloud API (verificación, firma y respuesta). Sin probar contra Meta todavía.

Variables en `.env.local`:
```
ANTHROPIC_API_KEY=...            # sin esto, solo funcionan urgencias y autorización
CITEAME_AI_MODEL=claude-haiku-5-5 # opcional; por defecto Haiku 5.5. Si falla en el piloto, claude-sonnet-5-5
WHATSAPP_TOKEN=...               # cuando se conecte Meta
WHATSAPP_APP_SECRET=...
WHATSAPP_VERIFY_TOKEN=...
APP_URL=https://citeame.co        # para los links que manda la asistente
CITEAME_SALES_WHATSAPP=57300...   # botón "escríbenos para pagar" en /activar
CITEAME_CONTACT_EMAIL=...         # correo de privacidad en los textos legales
ADMIN_SETUP_TOKEN=...             # ya está creado
```
Cada consultorio necesita su `whatsapp_phone_number_id` en la tabla `clinics` para que el webhook sepa a quién le llega el mensaje.

## Idiomas, avisos y correos
- **Idiomas (español, inglés, francés):** toda la app. Cada persona elige en el selector 🌐 (inicio, página del doctor, link de la cita, ingreso, panel y admin); si no ha elegido, se usa el idioma de su navegador y, si no es ninguno de los tres, español. Se guarda en la cookie `citeame_lang` y, si hay sesión, en la cuenta (para sus correos).
  - Textos en `src/i18n/messages/<sección>/{es,en,fr}.ts`. El español es la base; TypeScript obliga a que inglés y francés tengan las mismas claves. Servidor: `getMessages()`; cliente: `useMessages()`.
  - Lo que escriben los doctores (nombres, servicios, preguntas frecuentes) no se traduce.
  - **Ceci** responde en el idioma en que le escribe el paciente (lo detecta y lo guarda en la conversación). Sus mensajes fijos (urgencia, autorización de datos, pase al doctor) están en los tres idiomas, y la autorización se acepta con ACEPTO, ACCEPT o J'ACCEPTE. Las urgencias se detectan también en inglés y francés.
  - Las páginas legales en inglés y francés dicen que prevalece la versión en español.
- **Avisos al celular:** en Ajustes → Notificaciones el doctor los activa en cada dispositivo. Llegan cuando un paciente agenda desde la página o por WhatsApp, y cuando Ceci pasa una conversación o detecta una urgencia. Usan Web Push con llaves propias de la app (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, ya generadas en `.env.local`; no cambiarlas). Funciona con https (publicada) o en localhost; en iPhone hay que instalar el panel como app primero.
- **App en el celular:** el panel se instala desde el navegador (Android: menú → Instalar app; iPhone: Compartir → Agregar a inicio). Manifest en `src/app/manifest.ts`, íconos en `public/`, service worker en `public/sw.js`.
- **Correos (Resend, listo para conectar):** bienvenida al registrarse, "tu cuenta está activa" al aprobarse un pago, y recuperar contraseña (`/recuperar`: link de un solo uso que vence en 1 hora). Para activarlos: crear cuenta en resend.com, verificar el dominio y poner `RESEND_API_KEY` y `EMAIL_FROM="Citéame <hola@citeame.co>"` en `.env.local`. Sin llave, en el computador los correos se muestran en la consola del servidor; publicada sin llave, `/recuperar` pide escribirle al soporte.
- **Mi plan:** en Ajustes el doctor ve su plan y vencimiento, renueva por adelantado con Wompi y ve sus pagos. Desde 7 días antes del vencimiento aparece un aviso en el panel. En `/admin` el filtro "Vencen en 7 días" tiene un botón para recordarle por WhatsApp.
- **Primeros pasos:** el Hoy del doctor nuevo muestra una lista (foto, dirección, precios, horario, preguntas frecuentes, notificaciones, probar a Ceci, primera cita en línea) que desaparece al completarla.
- **Contra reservas falsas:** máximo 6 reservas por hora desde una misma conexión, máximo 3 citas próximas por celular en un consultorio, y un campo trampa invisible para robots.

## Recordatorios, lista de espera y alertas

- **Recordatorio antes de cada cita:** una tarea diaria (Vercel Cron, 8:00 a. m. de Colombia, `/api/cron/recordatorios`) manda un mensaje a las citas de las próximas 26 horas, una sola vez, solo a pacientes que autorizaron sus datos. Primero por WhatsApp; si no se puede, por correo si el paciente dejó correo.
- **Lista de espera automática:** cuando se cancela o se mueve una cita (desde el panel, el link del paciente o Ceci), al doctor le llega una notificación con cuántas personas esperan esa hora, y a los 3 primeros que la quieren les llega un WhatsApp con el link para reservarla (la primera persona que reserve se la queda).
- **Registro de cambios:** `/panel/registro` (Ajustes → Cuenta), solo para propietario, administrador o auditor.
- **Alertas de errores:** cada error del servidor queda en los logs de Vercel y, si hay correo configurado, llega a `ALERT_EMAIL` (máximo uno cada 15 minutos, sin datos de pacientes).

**Para encenderlo (Frank):**
1. En Vercel → Settings → Environment Variables: `CRON_SECRET` (una clave larga cualquiera, mínimo 16 caracteres). Sin ella la tarea no corre.
2. En Meta (WhatsApp Manager → Plantillas), crear dos plantillas de categoría **Utilidad** en español y poner sus nombres en `WHATSAPP_TEMPLATE_RECORDATORIO` y `WHATSAPP_TEMPLATE_ESPERA` (idioma en `WHATSAPP_TEMPLATE_IDIOMA`, por defecto `es`):
   - Recordatorio: `Hola {{1}}, te recordamos tu cita con {{2}} el {{3}}. Si necesitas cambiarla o cancelarla, entra aquí: {{4}}`
   - Hora liberada: `Hola {{1}}, se liberó una hora con {{2}} el {{3}}. Si la quieres, resérvala aquí antes de que alguien más la tome: {{4}}`
3. Para las alertas por correo: `ALERT_EMAIL` con tu correo (necesita Resend configurado).

Mientras WhatsApp no esté conectado, la pantalla final de la reserva no promete el recordatorio. En el plan Hobby de Vercel la tarea corre una vez al día; con Pro se puede pasar a cada hora para mandar también un aviso dos horas antes.

## Publicar (Supabase + Vercel)
1. **Base de datos (Supabase, región us-west-2):** la dirección "Transaction pooler" (puerto 6543) va en `.env.local` como `DATABASE_URL_PRODUCCION`. La Data API está apagada y todas las tablas tienen RLS (la app entra como dueña de las tablas).
2. **Tablas:** `npm run db:produccion` crea o actualiza las tablas en Supabase. Correrlo antes de publicar cada versión que traiga migraciones nuevas (carpeta `drizzle/`).
3. **Vercel:** importar el repositorio de GitHub, región `pdx1` (Oregon, junto a la base; ya está en `vercel.json`). En Settings → Environment Variables pegar el contenido de `.env.produccion` (lo genera Claude desde `.env.local`, con `SESSION_SECRET` y `ADMIN_SETUP_TOKEN` nuevos). Cambiar `APP_URL` por la dirección final.
4. **Después de publicar:** crear el administrador en `/admin/configurar?token=<ADMIN_SETUP_TOKEN>` y activar la verificación en dos pasos; en Wompi poner la URL de eventos `https://<dirección>/api/wompi`.
5. **Respaldos:** el plan gratis de Supabase no deja descargar copias. Descargar una copia completa cada semana desde `/admin/respaldos` o con `npm run respaldo:produccion` (queda en `.data/respaldos-produccion/`). Restaurar: `node scripts/restaurar-produccion.mjs <archivo> --confirmo-borrar-todo`.
6. **Probar contra Supabase desde el computador:** `npm run dev:supabase` (puerto 3200). Es lento desde Colombia (cada consulta viaja a Oregon); publicado en Vercel queda junto a la base.

## Estructura
- `src/db/schema.ts`: tablas (multi-consultorio: todo cuelga de `clinics`).
- `src/lib/availability.ts`: cálculo de horas libres. Lo usará también la recepcionista IA en la Fase 2.
- `src/app/actions/`: acciones del servidor (auth, panel, reservas públicas).
- Migraciones: `npx drizzle-kit generate` después de cambiar el esquema; se aplican solas al arrancar.
