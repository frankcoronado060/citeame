# Registro de cambios

Los cambios importantes de Citéame. El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Sin publicar]

### Agregado
- Plantillas para reportar errores y proponer mejoras, plantilla de pull request y código de conducta.
- Entorno listo para GitHub Codespaces (`.devcontainer/`).

### Cambiado
- Dependencias al día: Next.js 16.5.0, React 19.3.1, SDK de Anthropic 1.17.0, Tailwind 4.3.5, jose 6.3.0 y postgres 4.2.0.
- Dependabot ya no propone versiones mayores de TypeScript, ESLint, @types/node y web-push que hoy no son compatibles con el proyecto.

## 2026-12-08: código abierto

### Agregado
- Licencia MIT.
- README en español e inglés, `.env.example`, guía de contribución, política de seguridad y hoja de ruta.
- Integración continua en GitHub Actions: tipos, lint y pruebas en cada cambio.
- Dependabot para npm y GitHub Actions.

### Cambiado
- Los documentos internos de negocio salieron del repositorio.
- `package.json` declara Node 20 o más reciente.

## 2026-11-30

### Agregado
- Recordatorios automáticos de citas, aviso a la lista de espera, registro de cambios, alertas de errores y `robots.txt`.

## 2026-11-29: primera versión

### Agregado
- Agenda en línea para consultorios con página pública de reservas.
- Recepcionista IA por WhatsApp con detección de urgencias antes del modelo y topes de uso por consultorio.
- Citas sin choques garantizadas por la base de datos y sobrecupo del doctor.
- Registro de auditoría que solo admite agregar filas.
- Permisos por rol revisados en el servidor y prueba de aislamiento entre consultorios.
- Calendario privado para Google Calendar, iPhone u Outlook.
- Documentación de arquitectura, cumplimiento y escalabilidad.
