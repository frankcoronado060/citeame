# Citéame: estrategia y diferenciación (borrador 2, 28 nov 2026)

> **Decisiones de Frank (28 nov 2026):**
> - La app se vende **sola**. El servicio de contenido o marca personal de Frank **no va dentro de Citéame**; si lo vende, es aparte. La app tiene que hacer lo básico muy bien y valerse por sí misma.
> - Se mantiene la **recepcionista IA en WhatsApp** que agenda, reprograma y responde lo administrativo (nunca consejos médicos), y el **asistente del doctor** por voz o texto ("¿qué tengo mañana?").
>
> Fases: 1) cuentas multi-consultorio, panel y página pública con reservas · 2) recepcionista IA en WhatsApp + Google Calendar · 3) recordatorios, confirmaciones, lista de espera y reseñas · 4) asistente del doctor y resumen diario · 5) cobro mensual y página de ventas.

## El problema con "otra agenda médica"
Agendar citas en Colombia ya está resuelto, y en algunos casos gratis:
- **Doctoralia**: directorio que cobra por aparecer. Las quejas suelen ser por contratos de 12 meses con renovación automática.
- **AgendaPro, Medilink, Saludtools, Medesk, Doctocliq**: agenda, recordatorios e historia clínica, pensadas para clínicas. Varias tienen plan gratis. AgendaPro cobra el WhatsApp como extra.
- **WhatsApp Business gratis + secretaria**: lo que usa la mayoría de doctores independientes.

Si competimos solo en calendario, perdemos. Hay que ganar en lo que más le duele al médico independiente.

**Competidores directos con IA en WhatsApp (encontrados el 28 nov 2026, hay que vigilarlos):**
- **Leona Health:** copiloto IA dentro del WhatsApp del doctor. Levantó US$14M de a16z (dic 2025) y dice estar en 14 países de Latinoamérica. Anunció un agente que agenda solo.
- **Konko AI:** coordinación de pacientes con IA. Levantó US$6M y apunta a clínicas en México, Colombia y Costa Rica.
- **Aurora Inbox, LIDIA, DoktorAI, Chatfuel:** bots de citas por WhatsApp para clínicas, más genéricos.
- Conclusión: **no somos los primeros**. La ventaja tiene que venir de ser **los que el médico independiente colombiano ve primero** (contenido), de lo simple y del precio, no de ser los primeros en existir.

## Nuestra apuesta: la secretaria que no deja huecos
**Citéame = el médico independiente atiende y no pierde citas, sin pagar secretaria.**
Dos dolores que se miden en plata:
1. **Las citas perdidas.** Cada paciente que no llega es una consulta que no se cobra.
2. **El WhatsApp que no para.** El doctor o su secretaria pasan horas respondiendo "¿tiene cita el jueves?".

### Lo básico, hecho bien (sin esto no se vende)
1. Agenda en línea con horarios, tipos de consulta, duración y bloqueo de días. Se sincroniza con Google Calendar.
2. Link propio del doctor (`citeame.co/dra-ana`) para poner en Instagram, en Google y en WhatsApp.
3. El paciente agenda en menos de 30 segundos, desde el celular y sin crear cuenta.
4. Recordatorios por WhatsApp (24 h y 2 h antes) con botones de **Confirmar / Cancelar / Cambiar**. **Incluidos en el precio**.
5. Panel diario: quién viene hoy, quién confirmó y quién no.

### Lo que nos diferencia
| Diferencia | Por qué importa |
|---|---|
| **Recepcionista IA en WhatsApp**: el paciente escribe como siempre y la IA le agenda, le cambia o le cancela la cita, de día o de noche | Reemplaza buena parte del trabajo de una secretaria. El paciente no tiene que bajar nada ni llenar formularios |
| **Lista de espera automática**: si alguien cancela, la IA le ofrece el espacio al siguiente paciente de la lista | El hueco se llena solo |
| **Anticipo opcional** por Nequi o PSE (Wompi) para pacientes nuevos o para los que ya han faltado | La inasistencia baja cuando el paciente ya pagó algo |
| **Contador de plata recuperada**: "Este mes Citéame te salvó 7 citas = $840.000" | El doctor ve que la app se paga sola y no la cancela |
| **Asistente del doctor**: "¿qué tengo mañana?", "bloquéame el viernes" por voz o texto, y un resumen cada mañana | Maneja su agenda sin abrir ningún panel |
| **Listo en 5 minutos**, mes a mes, sin contrato | Contra los contratos de Doctoralia y la complejidad de los programas para clínicas |
| **Reseña en Google** pedida por WhatsApp después de la cita | Más pacientes nuevos sin hacer nada |

Frase para vender: **"Tu secretaria en WhatsApp: agenda sola, confirma sola y llena las cancelaciones sola."**

**Límite de la IA:** solo atiende lo administrativo. Si el paciente pregunta algo médico o urgente, responde con un mensaje fijo y le pasa la conversación al doctor.

### Fuera de la v1
Historia clínica, RIPS y facturación electrónica. La normativa (Res. 866/2021, Res. 1888/2025, el RDA) exige mucho, y ahí ya hay competidores fuertes. Si hace falta, nos integramos con uno de ellos más adelante.

## Precio (por validar)
- **Gratis**: hasta 20 citas al mes, sin IA ni WhatsApp. Sirve para que lo prueben.
- **Pro**: unos 120.000–150.000 COP al mes por doctor. Incluye la recepcionista IA y los recordatorios. Sigue siendo mucho más barato que una secretaria.
- **Consultorio**: unos 80.000 COP por doctor adicional, más usuario para la secretaria.
- Ejemplo: 4M al mes son unos 30 doctores en Pro. El software crece despacio al principio.
- Costos por doctor que hay que restar: mensajes de WhatsApp (Meta cobra por conversación) y uso de la IA.

## Lo que necesita una persona (Claude no lo puede hacer)
- **Vender**: aunque sea sin servicio, alguien tiene que conseguir los primeros 10 doctores.
- Crear la cuenta de WhatsApp Business API (verificación de Meta), la cuenta de Wompi y la clave de la API de IA, comprar el dominio y pagar el hosting.
- Política de tratamiento de datos (Ley 1581): revisarla con un abogado, porque son datos de salud, que la ley trata como sensibles.

## Próximos pasos
1. Claude: fase 1, la demo (cuentas, panel, link del doctor, reservas). El WhatsApp y la IA se simulan hasta tener las cuentas.
2. Frank: conseguir 5 doctores para un piloto gratis de 60 días. Medir inasistencias evitadas y mensajes que respondió la IA.
3. Definir quiénes son los socios y quién vende.
