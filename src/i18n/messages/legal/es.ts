/** Textos de "legal" (privacidad y términos) en español (idioma base). Esta es la versión que prevalece legalmente. */
const es = {
  shell: {
    effectiveSince: (date: string) => `Versión vigente desde el ${date}`,
    /** Nota de que la versión en español es la que prevalece. En español va vacía y no se muestra. */
    prevailNote: "",
  },
  updated: "28 de noviembre de 2026",
  privacy: {
    metaTitle: "Política de tratamiento de datos",
    title: "Política de tratamiento de datos personales",
    intro:
      "Esta política explica cómo Citéame trata los datos personales de los profesionales de la salud que usan la plataforma y de los pacientes que agendan citas con ellos, de acuerdo con la Ley 1581 de 2012, el Decreto 1377 de 2013 y demás normas colombianas de protección de datos.",
    s1Title: "1. Quién es responsable de qué",
    s1PatientsLabel: "Datos de los pacientes:",
    s1PatientsBefore: " el responsable es cada consultorio o profesional de la salud. Citéame actúa como ",
    s1PatientsRole: "encargado",
    s1PatientsAfter: ": guarda y procesa esos datos solo para prestarle el servicio al consultorio y según sus instrucciones.",
    s1ProsLabel: "Datos de los profesionales",
    s1ProsText: " (cuenta, correo, datos de pago): el responsable es Citéame.",
    s2Title: "2. Qué datos tratamos",
    s2Items: [
      "De pacientes: nombre, número de celular (WhatsApp), correo si lo da, citas (fecha, hora, tipo de consulta, estado), cómo conoció al consultorio y los mensajes que escribe por WhatsApp a la asistente.",
      "De profesionales: nombre, especialidad, datos del consultorio, correo, contraseña (guardada cifrada) y datos de facturación.",
    ],
    s2NoteBefore: "Citéame ",
    s2NoteStrong: "no guarda historia clínica",
    s2NoteAfter:
      " ni diagnósticos. Pedimos a los consultorios no escribir información clínica en las notas. Aun así, el hecho de tener una cita con un profesional de la salud puede considerarse un dato sensible, por lo que lo protegemos como tal.",
    s3Title: "3. Para qué los usamos",
    s3Items: [
      "Agendar, confirmar, cambiar y cancelar citas, y enviar recordatorios por WhatsApp.",
      "Responder preguntas administrativas mediante una asistente con inteligencia artificial (horarios, precios, dirección). La asistente no da consejos médicos.",
      "Mostrarle al consultorio sus propias estadísticas (citas, inasistencias, de dónde llegan sus pacientes).",
      "Administrar las cuentas de los profesionales, cobrar el servicio y darles soporte.",
    ],
    s3Note: "No vendemos datos personales ni los usamos para publicidad de terceros.",
    s4Title: "4. Autorización",
    s4Text:
      "Antes de agendar, el paciente autoriza el tratamiento de sus datos (en la página del consultorio o respondiendo “ACEPTO” por WhatsApp). Guardamos la fecha, el medio y la versión del texto aceptado. Si el consultorio registra a un paciente en persona, declara que obtuvo esa autorización; si no, el paciente no recibe mensajes automáticos hasta autorizar.",
    s5Title: "5. Con quién los compartimos",
    s5Intro: "Usamos proveedores que nos ayudan a prestar el servicio, con contratos que les exigen proteger los datos:",
    s5Items: [
      "Alojamiento y base de datos en la nube.",
      "Meta (WhatsApp Business) para enviar y recibir mensajes.",
      "Anthropic, para el modelo de inteligencia artificial de la asistente. Solo recibe lo necesario para responder cada conversación.",
      "La pasarela de pagos, para cobrar el servicio a los profesionales.",
    ],
    s5Note: "Algunos de estos proveedores están fuera de Colombia; la transferencia se hace con las garantías que exige la ley.",
    s6Title: "6. Tus derechos",
    s6Intro: "Como titular puedes conocer, actualizar, rectificar y pedir que se borren tus datos, revocar la autorización y pedir prueba de ella.",
    s6PatientsLabel: "Pacientes:",
    s6PatientsText: " escríbele al consultorio donde agendaste. También puedes escribirnos y le haremos llegar tu solicitud.",
    s6OthersLabel: "Profesionales y cualquier persona:",
    s6OthersText: " escríbenos a ",
    s6Deadlines:
      "Respondemos consultas en máximo 10 días hábiles y reclamos en máximo 15 días hábiles. Si no quedas conforme, puedes acudir a la Superintendencia de Industria y Comercio.",
    s7Title: "7. Seguridad y conservación",
    s7Text:
      "Usamos conexiones cifradas, contraseñas guardadas con cifrado irreversible, verificación en dos pasos para el equipo de Citéame, bloqueo ante intentos repetidos de acceso y respaldos diarios. El equipo de Citéame no lee las conversaciones ni los nombres de los pacientes. Conservamos los datos mientras el consultorio use el servicio y el tiempo que exija la ley; después se eliminan o se anonimizan.",
    s8Title: "8. Cambios",
    s8Text: "Si cambiamos esta política te avisaremos en la plataforma. La versión vigente siempre estará en esta página.",
  },
  terms: {
    metaTitle: "Términos y condiciones",
    title: "Términos y condiciones",
    intro: "Al crear una cuenta o usar Citéame aceptas estos términos. Si no estás de acuerdo, no uses la plataforma.",
    s1Title: "1. Qué es Citéame",
    s1Before:
      "Citéame es un software para que profesionales de la salud administren su agenda: página para agendar citas, recordatorios, una asistente con inteligencia artificial que atiende temas administrativos por WhatsApp y un panel con estadísticas. Citéame ",
    s1Strong: "no presta servicios de salud",
    s1After: " ni reemplaza el criterio del profesional.",
    s2Title: "2. Cuentas y acceso",
    s2Items: [
      "Cualquier profesional puede crear una cuenta, pero solo puede usar la plataforma cuando su plan esté pagado y activado por Citéame.",
      "Si el plan se vence, la página deja de recibir reservas y la asistente se pausa. Los datos se conservan y el profesional puede descargarlos.",
      "Eres responsable de mantener tu contraseña en secreto y de lo que hagan los usuarios que agregues a tu consultorio.",
    ],
    s3Title: "3. Pagos",
    s3Text: "Los planes se pagan por mes o por el periodo elegido, por adelantado. No hay contratos de permanencia: si no renuevas, el servicio se pausa al vencer.",
    s4Title: "4. Responsabilidades del profesional",
    s4Items: [
      "Obtener la autorización de sus pacientes para tratar sus datos cuando los registre directamente.",
      "No usar las notas de Citéame para guardar historia clínica ni diagnósticos.",
      "Revisar las conversaciones que la asistente le pasa, especialmente las marcadas como urgentes o como preguntas médicas.",
      "Mantener actualizados sus horarios, precios y datos de contacto, porque la asistente responde con esa información.",
    ],
    s5Title: "5. La asistente con inteligencia artificial",
    s5Text:
      "La asistente solo maneja temas administrativos. Ante preguntas médicas o señales de urgencia responde con mensajes fijos que remiten al profesional o a la línea de emergencias 123. Puede cometer errores en temas administrativos; el profesional puede tomar cualquier conversación en todo momento.",
    s6Title: "6. Disponibilidad",
    s6Text:
      "Trabajamos para que Citéame esté disponible siempre, pero puede haber interrupciones por mantenimiento o fallas de terceros (por ejemplo, WhatsApp). Hacemos respaldos diarios para proteger la información.",
    s7Title: "7. Datos personales",
    s7Before: "El tratamiento de datos se rige por la ",
    s7Link: "Política de tratamiento de datos",
    s7After: ".",
    s8Title: "8. Contacto",
    s8Before: "Escríbenos a ",
    s8After: ". Estos términos se rigen por las leyes de Colombia.",
  },
};

export default es;
