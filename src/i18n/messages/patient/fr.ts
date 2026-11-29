import type es from "./es";

const fr: typeof es = {
  madeWith: "Agenda propulsé par",
  weekdaysShort: ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"],

  doctor: {
    notFoundTitle: "Page introuvable",
    metaDescription: (doctorName: string) => `Prenez rendez-vous en ligne avec ${doctorName}.`,
    whereTitle: "Lieu de consultation",
    viewMap: "Voir sur la carte ↗",
    hoursTitle: "Horaires",
    closed: "Fermé",
    faqTitle: "Questions fréquentes",
    bookTitle: "Prenez rendez-vous",
    bookSubtitle: "Sans créer de compte. Moins d'une minute.",
    notBookable: "Pour le moment, ce cabinet ne prend pas de rendez-vous en ligne.",
    writeWhatsapp: (phone: string) => ` Écrivez-lui sur WhatsApp au ${phone}.`,
  },

  og: {
    alt: "Prenez rendez-vous en ligne",
    defaultSpecialty: "Agenda médical en ligne",
    cta: "Prenez rendez-vous ici",
    sub: "en moins d'une minute, sans appeler",
  },

  showcase: {
    procedures: "Actes et soins",
    priceFrom: (price: string) => `à partir de ${price}`,
    bookAssessment: "Prendre rendez-vous pour un bilan →",
    photos: "Photos",
    photoAlt: "Photo du cabinet",
    videos: "Vidéos",
    videoTitle: "Vidéo",
  },

  booking: {
    doneTitle: "C'est fait ! Votre rendez-vous est réservé",
    with: "avec",
    at: "à",
    doneWhatsapp: "Nous vous écrirons sur WhatsApp pour confirmer et vous rappeler votre rendez-vous.",
    manageLink: "Voir, modifier ou annuler mon rendez-vous",
    saveLink: "Gardez ce lien : il vous permet de modifier ou d'annuler sans appeler.",
    addToCalendar: "Ajouter à mon calendrier",
    waMessage: (clinicName: string, date: string, time: string) =>
      `Bonjour, je viens de prendre rendez-vous à ${clinicName} pour le ${date} à ${time}.`,
    writeClinic: "Écrire au cabinet",
    step1: "1 · Type de consultation",
    step2: "2 · Jour",
    step3: "3 · Heure",
    step4: "4 · Vos coordonnées",
    pickDayFirst: "Choisissez un jour pour voir les horaires disponibles.",
    noSlots: "Plus aucun créneau ce jour-là. Essayez un autre jour.",
    nameLabel: "Nom complet",
    phoneLabel: "Portable (WhatsApp)",
    referralLabel: "Comment nous avez-vous connus ?",
    consentBefore: (clinicName: string) =>
      `J'autorise ${clinicName} à utiliser mes coordonnées pour gérer mon rendez-vous et m'envoyer des rappels par WhatsApp, conformément à la`,
    consentLink: "politique de traitement des données",
    consentAfter: "(loi colombienne 1581 de 2012).",
    submitting: "Réservation…",
    submitAt: (time: string) => `Réserver · ${time}`,
    pickDayTime: "Choisissez un jour et une heure",
  },

  appointment: {
    metaTitle: "Votre rendez-vous",
    hello: (firstName: string) => `Bonjour ${firstName}`,
    title: (doctorName: string) => `Votre rendez-vous avec ${doctorName}`,
    defaultService: "Consultation",
    tooLate: (hours: number) =>
      `Votre rendez-vous a lieu dans moins de ${hours} heures : les modifications se font donc directement auprès du cabinet.`,
    writeWhatsapp: "Écrire sur WhatsApp",
    cancelled: "Ce rendez-vous est annulé.",
    bookNew: "En prendre un nouveau",
    questions: (phone: string) => `Des questions ? WhatsApp du cabinet : ${phone}`,
    calendarTitle: (doctor: string) => `Rendez-vous avec ${doctor}`,
    calendarDetails: (service: string, url: string) => `${service}. Pour modifier ou annuler : ${url}`,
    addToCalendar: "Ajouter à mon calendrier",
    addGoogle: "Google Agenda",
    addOther: "iPhone, Outlook ou autre",
  },

  manage: {
    couldNotComplete: "L'opération n'a pas pu aboutir",
    confirmAttendance: "Confirmer ma présence",
    changeDate: "Changer la date",
    cancelAppointment: "Annuler le rendez-vous",
    cancelQuestion: "Voulez-vous vraiment annuler votre rendez-vous ?",
    cancelHint: "Le créneau sera libéré pour un autre patient.",
    cancelling: "Annulation…",
    yesCancel: "Oui, annuler",
    noBack: "Non, revenir",
    newDay: "Nouveau jour",
    newTime: "Nouvelle heure",
    searching: "Recherche des créneaux…",
    noSlots: "Plus aucun créneau ce jour-là.",
    saveChange: "Enregistrer la modification",
  },

  errors: {
    name: "Indiquez votre nom complet",
    phone: "Indiquez votre numéro de portable à 10 chiffres",
    consent: "Vous devez accepter le traitement des données pour réserver",
    checkData: "Vérifiez vos informations",
    genericFail: "La réservation n'a pas pu aboutir. Réessayez dans quelques minutes.",
    notAccepting: "Ce cabinet ne prend pas de rendez-vous en ligne.",
    tooMany: "Vous avez fait trop de réservations d'affilée. Patientez un peu ou écrivez au cabinet.",
    maxUpcoming: (n: number) =>
      `Vous avez déjà ${n} rendez-vous à venir avec ce cabinet. Pour en prendre un autre, écrivez-lui directement ou annulez-en un depuis votre lien.`,
    slotTaken: "Quelqu'un vient de prendre ce créneau. Choisissez-en un autre, s'il vous plaît.",
    notFound: "Nous n'avons pas trouvé ce rendez-vous.",
    cantChange: "Ce rendez-vous ne peut plus être modifié en ligne. Écrivez au cabinet.",
    cantCancel: "Ce rendez-vous ne peut plus être annulé en ligne. Écrivez au cabinet.",
    pickDayTime: "Choisissez un jour et une heure.",
    slotUnavailable: "Ce créneau n'est plus disponible. Choisissez-en un autre.",
    nothingToConfirm: "Il n'y a rien à confirmer.",
  },
};

export default fr;
