import type es from "./es";

const fr: typeof es = {
  urgency:
    "S'il s'agit d'une urgence, appelez le *123* ou rendez-vous tout de suite aux urgences les plus proches. Ce chat sert uniquement aux rendez-vous et n'est pas consulté immédiatement. J'ai déjà prévenu le médecin.",
  medicalQuestion: "C'est le médecin qui doit répondre à cette question. Voulez-vous que je vous prenne un rendez-vous ou que je lui transmette votre message ?",
  unknown: "Je n'ai pas cette information. Je transmets votre message au médecin et on vous répondra bientôt.",
  patientRequest: "C'est fait, j'ai transmis votre message au médecin. Il vous répondra bientôt ici.",
  error: "Je ne peux pas vous répondre pour le moment. J'ai transmis votre message au cabinet, on vous écrira bientôt.",
  consentAccepted: "Merci ! Votre autorisation a bien été enregistrée.",
  consentRequest: (clinicName: string, privacyUrl: string) =>
    `Avant de réserver, nous avons besoin de votre autorisation. ${clinicName} utilisera votre nom et votre numéro WhatsApp ` +
    "uniquement pour gérer vos rendez-vous et vous envoyer des rappels, conformément à la loi colombienne 1581 de 2012. " +
    `Vous pouvez demander la suppression de vos données à tout moment. Politique complète : ${privacyUrl}\n\nSi vous êtes d'accord, répondez *J'ACCEPTE*.`,
  noAiKey: "La clé d'IA doit encore être configurée pour que je puisse vous aider.",
};

export default fr;
