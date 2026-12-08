# Citéame

[English version](README.en.md)

Agenda en línea, recordatorios y recepcionista con IA para médicos independientes en Colombia.

> **Estado del proyecto:** prototipo funcional en etapa temprana (versión 0.1.0). Lo mantiene una sola persona. Todavía no tiene consultorios usando la app con pacientes reales. Las integraciones con WhatsApp (Meta), los pagos en producción (Wompi) y el correo (Resend) están programadas, pero falta conectarlas o probarlas con cuentas reales. Ver [Estado actual](#estado-actual).

## El problema

Los médicos independientes suelen agendar por WhatsApp y a mano. Eso trae dos costos:

- **Citas perdidas:** cada paciente que no llega es una consulta que no se cobra.
- **Tiempo en mensajes:** el médico o su asistente pasan horas contestando "¿tiene cita el jueves?".

Citéame busca que el médico tenga su agenda en línea, que los pacientes reserven sin crear cuenta y que una asistente con IA atienda las preguntas administrativas. Nunca da consejos médicos.

## Qué hace hoy

Estas funciones están en el código y tienen pruebas automáticas. Que algo diga "programado" quiere decir que existe en el código pero no se ha probado con el servicio real.

| Área | Funciones | Estado |
|---|---|---|
| Consultorio | Registro, horarios, tipos de consulta, días bloqueados, varios usuarios con roles y permisos | Funciona en local y con Supabase |
| Agenda | Vista semanal, estados de la cita (confirmar, atendida, no asistió, cancelar), sobrecupo, sin choques de horario (lo garantiza la base de datos) | Funciona |
| Página pública | `/<slug>`: reserva en 4 pasos sin cuenta, consentimiento de datos (Ley 1581 de Colombia), link privado del paciente para confirmar, cambiar o cancelar | Funciona |
| Pacientes | Lista, búsqueda y alta. Solo datos de contacto, sin historia clínica | Funciona |
| Lista de espera | Cuando se libera una hora, se avisa a los primeros de la lista | Programado: el aviso por WhatsApp depende de conectar Meta |
| Recepcionista IA ("Ceci") | Agenda, cambia y cancela citas con herramientas validadas. Detecta urgencias antes de llamar al modelo y responde con mensajes fijos. Topes de uso por consultorio. Responde en español, inglés o francés | Probada en el simulador interno. Sin probar contra WhatsApp real |
| Recordatorios | Tarea diaria que avisa de las citas de las próximas 26 horas, por WhatsApp o por correo | Programado: necesita plantillas de Meta o Resend |
| Calendario | Link privado (iCalendar) para Google Calendar, iPhone u Outlook | Funciona |
| Pagos | Checkout de Wompi con firma de integridad, activación automática de la cuenta y webhook verificado | Probado con llaves de prueba. No en producción |
| Administración | Panel `/admin` con métricas por consultorio (sin nombres de pacientes), códigos de acceso, verificación en dos pasos, respaldos | Funciona |
| Seguridad | Bloqueo tras intentos fallidos, sesiones firmadas, cabeceras de seguridad, registro de auditoría que solo admite agregar filas, aislamiento entre consultorios con pruebas | Funciona |
| Idiomas | Interfaz en español, inglés y francés | Funciona |
| Buscador público | `/buscar` | Apagado por defecto |

## Arquitectura

- **Framework:** Next.js 16 (App Router, Server Actions) con React 19 y TypeScript.
- **Base de datos:** PostgreSQL con Drizzle ORM. En local usa PGlite (Postgres dentro de Node, sin instalar nada). En producción, Supabase u otro Postgres.
- **IA:** API de Anthropic (Claude) con el SDK oficial. Las acciones que hace la IA pasan por herramientas validadas con Zod.
- **Integraciones:** WhatsApp Cloud API, Wompi (pagos en Colombia), Resend (correo), Web Push.
- **Despliegue de referencia:** Vercel (región `pdx1`) y Supabase.

Más detalle en [`arquitectura/`](arquitectura/README.md). Pasos para publicar, conectar Wompi, WhatsApp y los recordatorios, y hacer respaldos: [`docs/operacion.md`](docs/operacion.md).

## Requisitos

- Node.js 20 o más reciente (se desarrolla con Node 24).
- npm.
- Nada más para correrlo en local: la base de datos se crea sola en `.data/`.

## Instalación local

```bash
git clone https://github.com/frankcoronado060/citeame.git
cd citeame
npm install
cp .env.example .env.local   # y completa al menos SESSION_SECRET
npm run dev -- -p 3100
```

O ábrelo sin instalar nada en GitHub Codespaces: botón **Code → Codespaces → Create codespace**. El entorno ya trae Node 24 y las dependencias.

Abre http://localhost:3100 y crea un consultorio en `/registro`. Para crear un administrador local, pon un valor en `ADMIN_SETUP_TOKEN` y abre `/admin/configurar?token=<ese valor>`.

Sin `ANTHROPIC_API_KEY`, la recepcionista solo responde con sus mensajes fijos (urgencias y autorización de datos). Sin llaves de Wompi, la activación se hace con códigos de acceso.

## Variables de entorno

Todas están en [`.env.example`](.env.example), con una línea que explica cada una. Ningún valor de ese archivo es real.

## Pruebas

```bash
npm test          # Vitest: cada archivo corre contra su propia base PGlite en memoria
npm run lint
npx next typegen && npx tsc --noEmit
```

Las pruebas no llaman a servicios externos: el SDK de Anthropic y los envíos están simulados.

## Estructura de carpetas

```
src/
  app/            Rutas de Next.js (panel, página pública, admin, API)
  app/actions/    Server Actions
  lib/            Lógica: disponibilidad, pagos, permisos, recordatorios, sesión...
  lib/assistant/  Motor de la recepcionista IA (herramientas, urgencias, mensajes fijos)
  db/             Esquema de Drizzle y conexión
  i18n/           Textos en es, en y fr
drizzle/          Migraciones SQL
tests/            Pruebas con Vitest
scripts/          Migrar, respaldar y restaurar
arquitectura/     Decisiones, cumplimiento y escalabilidad
docs/             Documentación del producto
```

## Estado actual

- Versión 0.1.0, prototipo en etapa temprana.
- Un mantenedor. Las contribuciones externas son bienvenidas (ver [CONTRIBUTING.md](CONTRIBUTING.md)).
- Sin usuarios reales todavía.
- Pendiente antes de manejar datos reales de pacientes: revisión legal (Ley 1581 de 2012), conexión y prueba de WhatsApp con Meta, y pagos en producción.

## Hoja de ruta

Ver [ROADMAP.md](ROADMAP.md).

## Seguridad

Para reportar una vulnerabilidad, sigue [SECURITY.md](SECURITY.md). No abras un issue público.

## Licencia

[MIT](LICENSE) © 2026 Frank Coronado. Puedes usar, copiar, modificar y distribuir el código, también con fines comerciales, siempre que conserves el aviso de copyright y la licencia.

La licencia cubre el código. El nombre y el logo de Citéame no están incluidos: si publicas tu propia versión, usa otro nombre.
