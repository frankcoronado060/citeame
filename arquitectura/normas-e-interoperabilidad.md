# Citéame: normas colombianas e interoperabilidad

Investigación del 29 nov 2026 en fuentes oficiales: minsalud.gov.co, normogramas de Supersalud, JEP, Cancillería y Keralty, la Guía FHIR del Ministerio y sic.gov.co. **Esto no es asesoría legal.** Algunos textos (Función Pública, Senado) no se pudieron abrir por fallas del sitio y se leyeron en normogramas oficiales equivalentes.

Supuesto: Citéame hoy solo maneja agenda, datos del paciente (nombre, teléfono, autorización), motivo de cita opcional, suscripción del médico y chat de WhatsApp con IA. Los datos están en EE. UU. (Supabase, Vercel, Anthropic, Meta).

## 1. Tabla de normas

| Norma | Fecha | Objeto | Vigencia verificada | URL oficial |
|---|---|---|---|---|
| Ley 1581 de 2012 | 17 oct 2012 (DO 48.587) | Régimen general de protección de datos. Los de salud son sensibles (art. 5). Transferencias internacionales (art. 26) | Vigente. Hay reformas en trámite (PL 282/2026 Cámara), ninguna aprobada | jurinfo.jep.gov.co/Normograma/Compilacion/docs/ley_1581_2012.htm |
| Decreto 1377 de 2013, compilado en el Decreto 1074 de 2015 (arts. 2.2.2.25.x) | 27 jun 2013 / 26 may 2015 | Autorización, políticas, transmisión y contrato de transmisión (2.2.2.25.5.1 y 5.2) | Vigente (compilado) | cancilleria.gov.co/sites/default/files/Normograma/docs/pdf/decreto_1074_2015_pr026.pdf |
| Decreto 090 de 2018 | 18 ene 2018 | RNBD: solo obligadas sociedades y ESAL con activos de más de 100.000 UVT, y entidades públicas | Vigente | funcionpublica.gov.co/eva/gestornormativo/norma_pdf.php?i=85039 |
| Circular Externa SIC 005 de 2017 (Circular Única, Tít. V, num. 3.2) | 10 ago 2017 | Países con nivel adecuado; **incluye a EE. UU.** | Sin cambios registrados en el normograma | cancilleria.gov.co/normograma/compilacion/docs/circular_superindustria_0005_2017.htm |
| Circular Externa SIC 002 de 2024 | 21 ago 2024 (DO 52.856) | Datos personales en sistemas de IA | Vigente (no se encontró derogatoria) | sedeelectronica.sic.gov.co (CE 002 del 21-ago-2024) |
| Circular Externa SIC 002 de 2025 | 7 oct 2025 (DO 53.268) | Transferencia de tecnología con datos personales. Remite a las reglas de transferencia internacional | Vigente | cancilleria.gov.co/normograma/compilacion/docs/circular_superindustria_0002_2025.htm |
| Ley 2015 de 2020 | 31 ene 2020 (DO 51.213) | Historia clínica electrónica interoperable | Vigente, sin modificaciones registradas | jurinfo.jep.gov.co/Normograma/Compilacion/docs/ley_2015_2020.htm |
| Res. 866 de 2021 (MSPS-MinTIC) | 25 jun 2021 (DO 51.716) | Conjunto de elementos de datos clínicos relevantes (49 elementos) para la IHCE | Vigente, sin modificaciones registradas | minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/DE/DIJ/resolucion-866-de-2021.pdf |
| Res. 1888 de 2025 | 15 sep 2025 (DO 53.244) | Adopta el RDA dentro de la IHCE | Vigente. Arts. 2, 3 y 5 modificados por la Res. 1799/2026 | minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/DE/DIJ/resolucion-1888-de-2025.pdf |
| Res. 1799 de 2026 | 5 ago 2026 (DO 53.615, 4 sep 2026) | Agrega el RDA de dispensación de medicamentos y amplía el alcance a gestores farmacéuticos | Vigente | minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/DE/DIJ/resolucion-1799-de-2026.pdf |
| Circular Externa MSPS 0019 de 2026 | 2026 (fecha no legible en el PDF) | Prescripción y dispensación de medicamentos UPC por RDA. Deja sin efecto la Circular 44/2025 | Publicada por Minsalud | minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/DE/DIJ/circular-externa-0019-de-2026.pdf |
| Res. 948 de 2026 | 14 may 2026 (DO 53.495) | RIPS como soporte de la factura electrónica de venta en salud. Deroga las Res. 2275/2023, 558/2024 y 1884/2024 | Vigente. Rechazos desde el 1 jun 2026 y ajustes de software desde el 1 jul 2026 | minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/DE/DIJ/resolucion-0948-de-2026.pdf |
| Res. 1732 de 2026 | 5 ago 2026 | Nuevo manual de habilitación; iba a derogar la Res. 3100/2019 | **Revocada en su totalidad** por la Res. 2080/2026. Nunca se publicó en el Diario Oficial | normograma.com/keralty/compilacion/docs/resolucion_minsaludps_1732_2026.htm |
| Res. 2080 de 2026 | 8 sep 2026 (DO 53.619) | Revoca la Res. 1732/2026 | Vigente. Confirma que siguen vigentes la Res. 3100/2019 y sus modificaciones | minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/DE/DIJ/resolucion-2080-de-2026.pdf |
| Res. 3100 de 2019 y modificaciones (2215/2020, 1317/2021, 1138, 1410 y 1719/2022, 544 y 648/2023, 465/2025) | 25 nov 2019 | Inscripción de prestadores y habilitación de servicios | **Vigente** según la Res. 2080/2026. Hay un proyecto de actualización (jul 2026) **no expedido**, hasta donde se pudo verificar | minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/DE/DIJ/Resolucion-3100-de-2019.pdf |
| Guía de Implementación FHIR RDA (CO) | v1.0.3, "Draft" del 29 dic 2025 | 47 perfiles FHIR R4 (4.0.1), 80 CodeSystems, 82 ValueSets | Publicada por Minsalud | vulcano.ihcecol.gov.co/guia/ (canónica fhir.minsalud.gov.co/rda) |
| Manuales IHCE (Operaciones v1.4 y v1.5, Gestión de llaves v5, Documento Maestro, colecciones Postman de sandbox) | 2025–2026 | Operación de la plataforma, autenticación OAuth2 y envío de Bundles | Publicados | minsalud.gov.co/ihce/Paginas/Recursos-de-Apoyo.aspx |

**No verificadas:** los identificadores exactos (URIs de tipo de documento, REPS, RETHUS) dentro de los perfiles FHIR, porque la guía no los mostró en las páginas consultadas; el estado final del proyecto de resolución de historia clínica de julio de 2026, que derogaría las Res. 1995/1999 y 839/2017 y que no se encontró expedido; y la normativa de telesalud, que no se investigó.

## 2. ¿Aplica hoy a Citéame? ¿Qué la haría aplicar?

**Ley 1581, Decreto 1074 y circulares SIC: SÍ APLICAN hoy.**
- *Roles.* El médico es **responsable** de los datos de sus pacientes. Citéame es **encargado**, porque los trata por cuenta del médico. Citéame es **responsable** de los datos de sus propios clientes, es decir, los médicos (suscripción y pagos).
- *Dato sensible.* El motivo de cita, e incluso la especialidad que se agenda (psiquiatría, oncología), puede revelar salud. Eso exige autorización explícita, informar que responder es facultativo (art. 6) y no condicionar la cita a darlo.
- *Datos en EE. UU.* Enviar los datos del paciente a Citéame y a sus subencargados (Supabase, Vercel, Anthropic, Meta) es una **transmisión** internacional. Requiere un **contrato de transmisión** (art. 2.2.2.25.5.2) entre el médico y Citéame, y contratos equivalentes con cada subencargado. EE. UU. figura como país adecuado (CE 005/2017).
- *IA.* La CE 002/2024 aplica al asistente de IA: proporcionalidad, privacidad desde el diseño y responsabilidad demostrada.
- *RNBD.* Hoy probablemente no aplica: los médicos personas naturales están excluidos, y una SAS pequeña lo está mientras sus activos no pasen de 100.000 UVT.

**Ley 2015/2020: NO aplica hoy.** Aplicaría si Citéame registrara la atención clínica: evolución, diagnóstico, órdenes o fórmulas. Eso lo convierte en software de historia clínica electrónica, con custodia, firma, inalterabilidad y entrega gratuita al paciente.

**Res. 866/2021: NO aplica hoy.** Sus obligados son prestadores, EPS y otros actores (art. 2). El art. 18 extiende la seguridad a "terceros que participen". Riesgo: el elemento "motivo de atención" (grupo 2) es dato clínico de la IHCE. Si Citéame lo estructura y lo exporta como dato clínico, se acerca a ese régimen.

**Res. 1888/2025 y 1799/2026 (RDA): NO aplican a Citéame.** El RDA es un documento FHIR (Composition dentro de un Bundle) que **el prestador** genera y envía al Ministerio después de cada atención. Hay cinco tipos: paciente, hospitalización, consulta externa, urgencias y dispensación.
- Plazos: 6 meses desde el 15 oct 2025, es decir, hasta el 15 abr 2026 aprox. Para gestores farmacéuticos, 6 meses desde el 1 sep 2026, es decir, hasta el 1 mar 2027 aprox.
- Los médicos clientes sí están obligados, pero lo cumplen con su software de historia clínica, no con una agenda.
- Aplicaría si Citéame registrara consultas o recetas, o si actuara como integrador del RDA.

**Res. 948/2026 (RIPS/FEV salud): NO aplica.** Citéame factura una suscripción de software a médicos, que es factura electrónica común DIAN, no un servicio de salud. Aplicaría si Citéame emitiera facturas de consultas a nombre del médico o generara RIPS.

**Res. 1732 → 2080/2026: confirmado.** La 1732 quedó revocada sin haber producido efectos. Rige la Res. 3100/2019.

**Res. 3100/2019 (habilitación): NO aplica a Citéame.** Obliga al médico como prestador o profesional independiente. Ojo: si la IA hiciera triaje, orientación clínica o teleconsulta, podría entrar en terreno de servicio de salud o telesalud (no verificado aquí).

## 3. Qué preparar técnicamente para interoperar sin volverse historia clínica

1. **Identificación del paciente estructurada:** tipo y número de documento en campos separados (CC, TI, CE, PA, PPT, RC…), primer y segundo nombre y apellido, fecha de nacimiento y sexo, todo opcional salvo lo mínimo. Así se puede mapear al perfil `PatientRDA` y a los 15 elementos de identificación de la Res. 866 sin pedir más de lo necesario.
2. **Identificación del médico y la sede:** tipo y número de documento, código de prestador REPS y sede. Corresponden a `PractitionerRDA`, `CareDeliveryOrganizationRDA` y Location.
3. **Modelo interno mapeable a FHIR R4 base:** `Patient`, `Practitioner`, `Organization`, `Location`, `Schedule`, `Slot` y `Appointment`. La guía RDA **no tiene perfil de cita**, así que conviene usar el recurso `Appointment` estándar de HL7 R4. Dejar preparado un endpoint de exportación FHIR (JSON) de citas, por ejemplo para que el software de historia clínica del médico abra la consulta con el paciente ya identificado.
4. **Motivo de cita "administrativo":** texto libre corto, marcado como sensible, cifrado, con retención limitada y **nunca** codificado en CIE-10 ni exportado como Condition u Observation.
5. **Consentimiento como dato:** guardar versión de la política, fecha, canal (WhatsApp o web), finalidades y si el paciente aceptó el dato sensible. Debe ser exportable y revocable.
6. **Auditoría y seguridad:** logs de acceso, cifrado, control por médico (RLS en Supabase), borrado y exportación a solicitud del titular, inventario de subencargados con sus contratos (DPA).
7. **IA:** enviar a Anthropic solo lo necesario, sin diagnósticos. Guardrail para que no dé consejo clínico, que derive al médico y que deje registro de la conversación con su retención.
8. **Futuro opcional:** si algún día se integra con la IHCE, se usarían la sandbox y las credenciales del Ministerio (OAuth2, gestión de llaves). Eso solo tiene sentido si Citéame decide ser historia clínica.

## 4. Puntos para abogado

- Confirmar los roles responsable/encargado, sobre todo el de **Meta (WhatsApp)** y el de Anthropic, y redactar el contrato de transmisión médico–Citéame y la cadena de subencargados.
- Definir si el motivo de cita y la especialidad son dato sensible de salud, y redactar la autorización explícita por WhatsApp (prueba, versión y menores de edad).
- Validar que las transmisiones a EE. UU. bastan con la lista de la CE 005/2017 y un contrato, y si hace falta algún aviso a la SIC.
- Revisar el RNBD a medida que Citéame crezca (umbral de 100.000 UVT) y quién inscribe cada base.
- Revisar la cláusula de no comercialización de datos de salud (Res. 866, art. 22) frente al modelo de negocio, por ejemplo analítica o métricas.
- Definir los límites del asistente de IA para que no sea servicio de salud ni telesalud (normativa no verificada aquí).
- Hacer seguimiento al proyecto de resolución de historia clínica (jul 2026), a la actualización de habilitación y al PL 282/2026 de reforma de la Ley 1581.
