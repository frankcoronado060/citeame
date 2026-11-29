import type es from "./es";

const en: typeof es = {
  urgency:
    "If this is an emergency, call *123* or go to the nearest emergency room now. This chat is only for appointments and isn't checked right away. I've already let the doctor know.",
  medicalQuestion: "That question has to be answered by the doctor. Would you like me to book an appointment or pass your message on?",
  unknown: "I don't have that information. I'll pass your message to the doctor and they'll get back to you soon.",
  patientRequest: "Done, I passed your message to the doctor. They'll reply here soon.",
  error: "I can't reply right now. I passed your message to the practice and they'll write to you soon.",
  consentAccepted: "Thank you! Your authorization has been recorded.",
  consentRequest: (clinicName: string, privacyUrl: string) =>
    `Before booking we need your authorization. ${clinicName} will use your name and WhatsApp number ` +
    "only to manage your appointments and send you reminders, under Colombian Law 1581 of 2012. " +
    `You can ask us to delete your data at any time. Full policy: ${privacyUrl}\n\nIf you agree, reply *ACCEPT*.`,
  noAiKey: "The AI key still needs to be set up before I can help you.",
};

export default en;
