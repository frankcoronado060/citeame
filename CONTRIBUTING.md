# Cómo contribuir a Citéame

Gracias por tu interés. Citéame lo mantiene una sola persona, así que las respuestas pueden tardar unos días. Al participar aceptas el [código de conducta](CODE_OF_CONDUCT.md).

> **Licencia:** el proyecto usa la [licencia MIT](LICENSE). Al mandar un pull request aceptas que tu aporte se publique con esa misma licencia. Para cambios grandes, abre primero un issue.

## Reportar un problema

- Busca primero si ya existe un issue parecido.
- Di qué hiciste, qué esperabas y qué pasó. Agrega la versión de Node y el sistema operativo.
- **Nunca pegues datos reales de pacientes, llaves ni contenido de `.env.local`.**
- Las vulnerabilidades de seguridad no van en issues públicos: sigue [SECURITY.md](SECURITY.md).

## Preparar el entorno

```bash
npm install
cp .env.example .env.local   # completa SESSION_SECRET
npm run dev -- -p 3100
```

No hace falta instalar Postgres: en local se usa PGlite. También puedes abrirlo en GitHub Codespaces sin instalar nada.

## Antes de abrir un pull request

1. Crea una rama desde `main`.
2. Haz un cambio por pull request, pequeño y con un propósito claro.
3. Si cambias el esquema de la base, genera la migración con `npx drizzle-kit generate` y súbela junto al cambio.
4. Agrega o actualiza las pruebas en `tests/`.
5. Revisa que todo pase:
   ```bash
   npm test
   npm run lint
   npx next typegen && npx tsc --noEmit
   ```
6. Explica en el pull request qué cambia y por qué.

## Reglas del proyecto

- **Datos de salud:** Citéame no guarda historia clínica. No agregues campos clínicos sin abrir antes un issue para discutirlo.
- **La IA no da consejos médicos.** Cualquier cambio en la recepcionista tiene que mantener la detección de urgencias antes del modelo y los mensajes fijos.
- **Aislamiento entre consultorios:** toda consulta a la base se filtra por `clinicId`. Las pruebas de `tests/aislamiento.test.ts` tienen que seguir pasando.
- **Textos:** el español es la base. Si agregas un texto, ponlo también en inglés y francés en `src/i18n/messages/`.
- **Sin secretos en el código.** Todo va en variables de entorno y se documenta en `.env.example`.
