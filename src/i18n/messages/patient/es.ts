/** Textos de "patient" en español (idioma base): página del doctor, reservar y link privado de la cita. */
const es = {
  /** Pie de la página del doctor y de la cita: "Agenda hecha con [logo]". */
  madeWith: "Agenda hecha con",
  /** Días cortos del calendario (0 = domingo). */
  weekdaysShort: ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"],

  doctor: {
    notFoundTitle: "Página no encontrada",
    metaDescription: (doctorName: string) => `Agenda tu cita con ${doctorName} en línea.`,
    whereTitle: "Dónde atiende",
    viewMap: "Ver en el mapa ↗",
    hoursTitle: "Horario",
    closed: "Cerrado",
    faqTitle: "Preguntas frecuentes",
    bookTitle: "Agenda tu cita",
    bookSubtitle: "Sin crear cuenta. Toma menos de un minuto.",
    notBookable: "Por ahora este consultorio no recibe reservas en línea.",
    writeWhatsapp: (phone: string) => ` Escríbele al WhatsApp ${phone}.`,
  },

  og: {
    alt: "Agenda tu cita en línea",
    defaultSpecialty: "Agenda médica en línea",
    cta: "Agenda tu cita aquí",
    sub: "en menos de un minuto, sin llamar",
  },

  showcase: {
    procedures: "Procedimientos",
    priceFrom: (price: string) => `desde ${price}`,
    bookAssessment: "Agendar valoración →",
    photos: "Fotos",
    photoAlt: "Foto del consultorio",
    videos: "Videos",
    videoTitle: "Video",
  },

  booking: {
    doneTitle: "¡Listo! Tu cita quedó agendada",
    with: "con",
    at: "a las",
    doneWhatsapp: "Te escribiremos por WhatsApp para confirmar y recordarte la cita.",
    manageLink: "Ver, cambiar o cancelar mi cita",
    saveLink: "Guarda este link: con él puedes cambiar o cancelar sin llamar.",
    addToCalendar: "Agregar a mi calendario",
    waMessage: (clinicName: string, date: string, time: string) =>
      `Hola, acabo de agendar una cita en ${clinicName} para el ${date} a las ${time}.`,
    writeClinic: "Escribir al consultorio",
    step1: "1 · Tipo de consulta",
    step2: "2 · Día",
    step3: "3 · Hora",
    step4: "4 · Tus datos",
    pickDayFirst: "Elige un día para ver las horas disponibles.",
    noSlots: "No quedan horas libres ese día. Prueba con otro.",
    nameLabel: "Nombre completo",
    phoneLabel: "Celular (WhatsApp)",
    referralLabel: "¿Cómo nos conociste?",
    consentBefore: (clinicName: string) =>
      `Autorizo a ${clinicName} a usar mis datos de contacto para gestionar mi cita y enviarme recordatorios por WhatsApp, según la`,
    consentLink: "política de tratamiento de datos",
    consentAfter: "(Ley 1581 de 2012).",
    submitting: "Agendando…",
    submitAt: (time: string) => `Agendar · ${time}`,
    pickDayTime: "Elige día y hora",
  },

  appointment: {
    metaTitle: "Tu cita",
    hello: (firstName: string) => `Hola, ${firstName}`,
    title: (doctorName: string) => `Tu cita con ${doctorName}`,
    defaultService: "Consulta",
    tooLate: (hours: number) =>
      `Faltan menos de ${hours} horas para tu cita, así que los cambios se hacen directamente con el consultorio.`,
    writeWhatsapp: "Escribir por WhatsApp",
    cancelled: "Esta cita está cancelada.",
    bookNew: "Agendar una nueva",
    questions: (phone: string) => `¿Dudas? WhatsApp del consultorio: ${phone}`,
    calendarTitle: (doctor: string) => `Cita con ${doctor}`,
    calendarDetails: (service: string, url: string) => `${service}. Para cambiar o cancelar: ${url}`,
    addToCalendar: "Agregar a mi calendario",
    addGoogle: "Google Calendar",
    addOther: "iPhone, Outlook u otro",
  },

  manage: {
    couldNotComplete: "No se pudo completar",
    confirmAttendance: "Confirmar mi asistencia",
    changeDate: "Cambiar fecha",
    cancelAppointment: "Cancelar cita",
    cancelQuestion: "¿Seguro que quieres cancelar tu cita?",
    cancelHint: "El espacio quedará libre para otro paciente.",
    cancelling: "Cancelando…",
    yesCancel: "Sí, cancelar",
    noBack: "No, volver",
    newDay: "Nuevo día",
    newTime: "Nueva hora",
    searching: "Buscando horas…",
    noSlots: "No quedan horas ese día.",
    saveChange: "Guardar cambio",
  },

  /** Mensajes de error de las acciones de servidor (reservar y gestionar la cita). */
  errors: {
    name: "Escribe tu nombre completo",
    phone: "Escribe tu celular con 10 dígitos",
    consent: "Debes aceptar el tratamiento de datos para agendar",
    checkData: "Revisa los datos",
    genericFail: "No pudimos agendar. Intenta de nuevo en unos minutos.",
    notAccepting: "Este consultorio no está recibiendo reservas en línea.",
    tooMany: "Hiciste muchas reservas seguidas. Espera un rato o escríbele al consultorio.",
    maxUpcoming: (n: number) =>
      `Ya tienes ${n} citas próximas con este consultorio. Para otra, escríbele directamente o cancela una desde tu link.`,
    slotTaken: "Alguien acaba de tomar esa hora. Elige otra, por favor.",
    notFound: "No encontramos esta cita.",
    cantChange: "Esta cita ya no se puede cambiar en línea. Escribe al consultorio.",
    cantCancel: "Esta cita ya no se puede cancelar en línea. Escribe al consultorio.",
    pickDayTime: "Elige día y hora.",
    slotUnavailable: "Esa hora ya no está disponible. Elige otra.",
    nothingToConfirm: "No hay nada que confirmar.",
  },
};

export default es;
