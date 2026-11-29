# Escalabilidad y plan de prueba de carga

## Estado actual

| Pieza | Hoy | Límite práctico | Siguiente paso (cuando haga falta) |
|---|---|---|---|
| Vercel | Plan Hobby, región Oregon (pdx1), junto a la base | Técnicamente cientos de consultorios | **Pro antes del primer cliente pagando** (Hobby no permite uso comercial) |
| Supabase | Plan Free, transaction pooler, máx. 3 conexiones por función | Decenas de consultorios (500 MB; las fotos ocupan espacio) | Pro (respaldos diarios); fotos a Storage |
| Consultas | Todas filtran por consultorio con índice (`clinic_id` + fecha o estado) | — | Revisar con `EXPLAIN` cuando una tabla pase de 100 mil filas |
| Índices nuevos | Citas por paciente; eventos de IA por consultorio (0018) | — | — |
| IA | Haiku 5.5, topes por número y por consultorio, consumo medido | Lineal con el uso | Caché de prompt (ahorro), alertas de gasto |
| Tareas programadas | No hay | — | Vercel Cron para recordatorios cuando WhatsApp esté conectado |
| Monitoreo | Logs de Vercel (1 h en Hobby) | — | Alertas de errores (Vercel o Sentry gratis) |
| Respaldo | Manual completo, probado | Riesgo humano | Supabase Pro o tarea automática |

## Plan de prueba de carga (no ejecutado)

**Nunca contra producción.** Se hace contra una copia: otro proyecto de Supabase (gratis) restaurado desde un respaldo, y una URL de vista previa de Vercel apuntando a esa base.

**Herramienta sugerida:** k6 (gratis, se instala solo en el computador que corre la prueba, no en el proyecto).

**Escenarios, de menor a mayor:**
1. *Página pública de un doctor:* 50 → 200 visitas por segundo durante 5 min. Meta: 95 % bajo 1 s, cero errores.
2. *Reservas simultáneas:* 100 pacientes intentando el **mismo** horario a la vez. Meta: exactamente 1 cita creada, 99 respuestas "ocupado", cero errores 500. (La regla de exclusión ya lo garantiza en las pruebas automáticas; esto lo confirma con Supabase real.)
3. *Panel:* 50 doctores navegando agenda y pacientes. Meta: 95 % bajo 1,5 s.
4. *WhatsApp simulado:* avisos firmados con un secreto de prueba y el modelo simulado (`ANTHROPIC_API_KEY` vacía → respuesta fija), 20 mensajes por segundo. Meta: cada mensaje una sola respuesta, sin acumulación.

**Qué medir:** tiempo de respuesta (p50, p95), errores, conexiones abiertas en Supabase (que no lleguen al límite del pooler), duración de las funciones en Vercel.

**Qué cambiar según el resultado:** subir `DB_POOL_MAX`, pasar fotos a Storage, cachear la página pública por unos segundos, mover tareas pesadas a una cola.
