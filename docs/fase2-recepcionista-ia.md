# Fase 2: recepcionista IA en WhatsApp (especificación, 28 nov 2026)

> Documento para quien construya la fase 2. La fase 1 (cuentas, panel y página pública) la está construyendo otra sesión en `src/**`. Este documento no toca código.

## Qué hace y qué NO hace
**Sí hace (lo administrativo):**
- Agendar, cambiar y cancelar citas.
- Contar horarios disponibles, precios, dirección, cómo llegar, medios de pago y qué llevar a la cita.
- Responder las FAQs que el doctor cargó en el panel.
- Anotar al paciente en la lista de espera y ofrecerle los espacios que se liberen.
- Pedir el anticipo cuando el doctor lo tenga activado.

**Nunca hace:**
- Dar consejos médicos, interpretar síntomas o exámenes, sugerir medicamentos o dosis.
- Decir si algo "es grave" o "puede esperar".
- Inventar horarios, precios o datos que no estén en el panel.

## Regla de seguridad (no negociable)
1. **Urgencia.** Si el mensaje trae señales de urgencia (dolor en el pecho, dificultad para respirar, sangrado fuerte, desmayo, ideas de hacerse daño, embarazo con sangrado, "es urgente", etc.), la IA responde **un mensaje fijo, sin generar texto propio**:
   > "Si es una urgencia, llama al **123** o ve a urgencias más cercanas ahora. Este chat es solo para citas y no se revisa de inmediato. Ya le avisé al doctor."
   Después marca la conversación como **urgente** y avisa al doctor.
2. **Pregunta médica sin urgencia.** Mensaje fijo:
   > "Esa pregunta la tiene que responder el doctor. ¿Quieres que te agende una cita o que le pase tu mensaje?"
   La conversación queda marcada como **pasada al doctor**.
3. **Dudas de la IA.** Si no está segura de algo, pasa la conversación al doctor. Es mejor pasarla de más que inventar.
4. El doctor o la secretaria pueden **tomar la conversación** desde el panel en cualquier momento. Mientras tanto, la IA no responde en ese chat.

## Flujos principales

### A. Agendar
1. Paciente: "Hola, quiero una cita".
2. IA: pregunta el tipo de consulta (si el doctor tiene varias) y le muestra 3 opciones de horario cercanas, como botones o lista de WhatsApp.
3. Paciente elige.
4. IA: pide nombre completo, documento (si el doctor lo exige) y la **autorización de datos** (Ley 1581) con un botón "Acepto". Sin ese "Acepto" no se agenda.
5. Si el anticipo está activo: manda el link de pago (Wompi). El espacio queda **reservado 30 min**; si no paga en ese tiempo, se libera.
6. Confirma: fecha, hora, dirección, precio y un link para cambiar o cancelar.

### B. Cambiar o cancelar
- La IA identifica al paciente por su número de WhatsApp. Si tiene varias citas, pregunta cuál.
- Cambiar: ofrece 3 horarios nuevos.
- Cancelar: confirma y libera el espacio, lo que **dispara la lista de espera** (flujo D).
- Las políticas del doctor (por ejemplo "cancelar con 24 h") se aplican y se le explican al paciente. Lo que hacer con el anticipo lo decide el doctor en ajustes.

### C. Recordatorios (fase 3, pero la IA los atiende)
- 24 h antes y 2 h antes: plantilla de WhatsApp con botones **Confirmar / Cambiar / Cancelar**.
- Si responde "Cambiar", sigue el flujo B.
- Sin respuesta 2 h antes: la cita queda "sin confirmar" en el panel, resaltada.

### D. Lista de espera
1. Se libera un espacio.
2. La IA le escribe al primero de la lista que pidió ese día o esa franja: "Se liberó un espacio el jueves a las 3:00 p. m. ¿Lo quieres? Tienes 20 minutos."
3. Si responde "Sí", lo agenda. Si no responde o dice "No", pasa al siguiente.
4. Si el espacio se llena, se suma al **contador de plata recuperada** con el valor de la consulta.

### E. Fuera de lo que sabe
"No tengo esa información. Le paso tu mensaje al doctor y te responde pronto." → la conversación se marca como **pasada al doctor**.

## Asistente del doctor (fase 4, mismo motor)
El doctor le escribe o le manda un audio desde **su** número registrado:
- "¿Qué tengo mañana?" → lista de citas con su estado de confirmación.
- "Bloquéame el viernes en la tarde" → antes de hacer cambios, pide confirmación con un botón. Si hay citas afectadas, pregunta si les avisa a los pacientes y les ofrece cambio.
- Resumen cada mañana a la hora que él elija: citas del día, sin confirmar, conversaciones pendientes y plata recuperada en la semana.
- **Seguridad:** el asistente del doctor solo responde al número del doctor (y al de la secretaria, si tiene). Un paciente nunca puede ver la agenda de otros.

## Cómo se construye (propuesta técnica)
- **WhatsApp Cloud API** (Meta, directo) con un webhook en la app. Un número por consultorio. Al comienzo puede servir un número de Citéame compartido, mientras cada doctor verifica el suyo.
- **Modelo de IA:** Claude Haiku 5.5 (`claude-haiku-5-5`) para las respuestas, porque es rápido y barato. Si una conversación se complica, se puede escalar a Sonnet 5.5.
- **Herramientas (tool use)** que el modelo puede llamar, y nada más: `buscar_horarios`, `crear_cita`, `cambiar_cita`, `cancelar_cita`, `agregar_lista_espera`, `crear_link_pago`, `pasar_a_doctor`, `responder_faq`. **El modelo nunca escribe en la base de datos directamente.** Las herramientas validan todo (horario libre, paciente correcto, autorización aceptada).
- **Detección de urgencia antes del modelo:** una lista de palabras y frases que se revisa primero. Si salta, se manda el mensaje fijo sin pasar por la IA. El modelo también puede llamar `pasar_a_doctor` con el motivo "urgencia".
- **Registro:** guardar cada conversación, cada herramienta que se llamó y cada paso al doctor, para revisar errores del piloto.
- **Datos:** mandarle al modelo solo lo necesario (nombre, horarios, FAQs). Nada de historia clínica (no existe en la v1).

## Qué medir en el piloto
- % de conversaciones que la IA resolvió sin pasar al doctor.
- Citas agendadas por WhatsApp frente a las agendadas por la página.
- Inasistencias antes y después, y espacios llenados con la lista de espera.
- **Errores graves = 0:** ningún consejo médico, ninguna cita en un horario ocupado, ningún dato de un paciente mostrado a otro. Revisar a mano todas las conversaciones de las primeras 2 semanas.

## Pacientes creados a mano desde el panel (autorización de datos)
La Ley 1581 pide poder **demostrar** la autorización. Al crear un paciente a mano:
- Hay dos opciones obligatorias, y una tiene que elegirse:
  1. **"Autorizó en el consultorio"** (firmó papel o dio la autorización en persona) → `data_consent_source = "presencial"`, con la fecha y el usuario del panel que lo marcó.
  2. **"Pedirle autorización por WhatsApp"** → el paciente queda **sin autorización**, y el primer mensaje que recibe es la solicitud con el botón "Acepto" (`data_consent_source = "whatsapp"`).
- **Mientras no haya autorización:** no se le mandan recordatorios, ni ofertas de la lista de espera, ni nada distinto de la solicitud de autorización. La IA tampoco le agenda hasta que acepte (flujo A, paso 4).
- En el panel aparece "⚠ sin autorización" y el botón "Pedir autorización".
- Si el paciente rechaza o no responde, se puede atender igual en el consultorio, pero no recibe mensajes automáticos.

## Lo que necesita la fase 1 para que esto encaje
Ya se lo pedí a la sesión que construye la fase 1: estados de cita, lista de espera, anticipo, valor de la consulta, autorización de datos guardada, FAQs y la marca de "conversación pasada al doctor / urgente".
