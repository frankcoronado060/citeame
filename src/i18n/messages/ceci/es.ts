/** Mensajes fijos de Ceci (se envían tal cual, sin pasar por el modelo). Español, idioma base. */
const es = {
  urgency:
    "Si es una urgencia, llame al *123* o vaya ya a las urgencias más cercanas. Este chat es solo para citas y no se revisa de inmediato. Ya le avisé al doctor.",
  medicalQuestion: "Esa pregunta la tiene que responder el doctor. ¿Quiere que le agende una cita o que le pase su mensaje?",
  unknown: "No tengo esa información. Le paso su mensaje al doctor y le responden pronto.",
  patientRequest: "Listo, le pasé su mensaje al doctor. Le responde pronto por aquí.",
  error: "En este momento no puedo responderle. Le pasé su mensaje al consultorio y le escriben pronto.",
  consentAccepted: "¡Gracias! Quedó registrada su autorización.",
  consentRequest: (clinicName: string, privacyUrl: string) =>
    `Antes de agendar necesitamos su autorización. ${clinicName} usará su nombre y su número de WhatsApp ` +
    "solo para gestionar sus citas y enviarle recordatorios, según la Ley 1581 de 2012. " +
    `Puede pedir que borremos sus datos cuando quiera. Política completa: ${privacyUrl}\n\nSi está de acuerdo, responda *ACEPTO*.`,
  noAiKey: "Falta configurar la clave de IA para que pueda ayudarte.",
};

export default es;
