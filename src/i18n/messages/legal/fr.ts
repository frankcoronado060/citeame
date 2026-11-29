import type es from "./es";

const fr: typeof es = {
  shell: {
    effectiveSince: (date: string) => `Version en vigueur depuis le ${date}`,
    prevailNote:
      "Cette traduction est fournie à titre indicatif. Seule la version espagnole de ce document fait foi juridiquement et prévaut en cas de divergence.",
  },
  updated: "28 novembre 2026",
  privacy: {
    metaTitle: "Politique de traitement des données",
    title: "Politique de traitement des données personnelles",
    intro:
      "Cette politique explique comment Citéame traite les données personnelles des professionnels de santé qui utilisent la plateforme et des patients qui prennent rendez-vous avec eux, conformément à la loi 1581 de 2012, au décret 1377 de 2013 et aux autres normes colombiennes de protection des données.",
    s1Title: "1. Qui est responsable de quoi",
    s1PatientsLabel: "Données des patients :",
    s1PatientsBefore: " le responsable du traitement est chaque cabinet ou professionnel de santé. Citéame agit en tant que ",
    s1PatientsRole: "sous-traitant",
    s1PatientsAfter: " : il conserve et traite ces données uniquement pour fournir le service au cabinet et selon ses instructions.",
    s1ProsLabel: "Données des professionnels",
    s1ProsText: " (compte, e-mail, données de paiement) : le responsable du traitement est Citéame.",
    s2Title: "2. Quelles données nous traitons",
    s2Items: [
      "Des patients : nom, numéro de portable (WhatsApp), e-mail s'il est fourni, rendez-vous (date, heure, type de consultation, statut), la façon dont ils ont connu le cabinet et les messages qu'ils envoient à l'assistante sur WhatsApp.",
      "Des professionnels : nom, spécialité, informations sur le cabinet, e-mail, mot de passe (stocké chiffré) et données de facturation.",
    ],
    s2NoteBefore: "Citéame ",
    s2NoteStrong: "ne conserve pas de dossier médical",
    s2NoteAfter:
      " ni de diagnostic. Nous demandons aux cabinets de ne pas écrire d'informations cliniques dans les notes. Malgré cela, le simple fait d'avoir un rendez-vous avec un professionnel de santé peut être considéré comme une donnée sensible ; nous la protégeons donc comme telle.",
    s3Title: "3. À quoi nous les utilisons",
    s3Items: [
      "Prendre, confirmer, modifier et annuler des rendez-vous, et envoyer des rappels par WhatsApp.",
      "Répondre aux questions administratives grâce à une assistante dotée d'intelligence artificielle (horaires, tarifs, adresse). L'assistante ne donne pas de conseils médicaux.",
      "Montrer au cabinet ses propres statistiques (rendez-vous, absences, provenance de ses patients).",
      "Gérer les comptes des professionnels, facturer le service et leur apporter une assistance.",
    ],
    s3Note: "Nous ne vendons pas de données personnelles et ne les utilisons pas pour de la publicité de tiers.",
    s4Title: "4. Autorisation",
    s4Text:
      "Avant de prendre rendez-vous, le patient autorise le traitement de ses données (sur la page du cabinet ou en répondant « ACEPTO » sur WhatsApp). Nous conservons la date, le moyen et la version du texte accepté. Si le cabinet enregistre un patient en personne, il déclare avoir obtenu cette autorisation ; à défaut, le patient ne reçoit pas de messages automatiques tant qu'il n'a pas donné son autorisation.",
    s5Title: "5. Avec qui nous les partageons",
    s5Intro: "Nous faisons appel à des prestataires qui nous aident à fournir le service, avec des contrats qui les obligent à protéger les données :",
    s5Items: [
      "Hébergement et base de données dans le cloud.",
      "Meta (WhatsApp Business) pour envoyer et recevoir des messages.",
      "Anthropic, pour le modèle d'intelligence artificielle de l'assistante. Il ne reçoit que ce qui est nécessaire pour répondre à chaque conversation.",
      "La passerelle de paiement, pour facturer le service aux professionnels.",
    ],
    s5Note: "Certains de ces prestataires sont situés hors de Colombie ; le transfert est effectué avec les garanties exigées par la loi.",
    s6Title: "6. Vos droits",
    s6Intro:
      "En tant que personne concernée, vous pouvez accéder à vos données, les mettre à jour, les rectifier et en demander la suppression, révoquer votre autorisation et en demander la preuve.",
    s6PatientsLabel: "Patients :",
    s6PatientsText: " écrivez au cabinet où vous avez pris rendez-vous. Vous pouvez aussi nous écrire et nous lui transmettrons votre demande.",
    s6OthersLabel: "Professionnels et toute autre personne :",
    s6OthersText: " écrivez-nous à ",
    s6Deadlines:
      "Nous répondons aux demandes sous 10 jours ouvrables maximum et aux réclamations sous 15 jours ouvrables maximum. Si vous n'êtes pas satisfait, vous pouvez saisir la Superintendance de l'Industrie et du Commerce (SIC).",
    s7Title: "7. Sécurité et conservation",
    s7Text:
      "Nous utilisons des connexions chiffrées, des mots de passe stockés avec un chiffrement irréversible, la vérification en deux étapes pour l'équipe de Citéame, le blocage en cas de tentatives d'accès répétées et des sauvegardes quotidiennes. L'équipe de Citéame ne lit pas les conversations ni les noms des patients. Nous conservons les données tant que le cabinet utilise le service et pendant la durée exigée par la loi ; elles sont ensuite supprimées ou anonymisées.",
    s8Title: "8. Modifications",
    s8Text: "Si nous modifions cette politique, nous vous en informerons sur la plateforme. La version en vigueur sera toujours disponible sur cette page.",
  },
  terms: {
    metaTitle: "Conditions générales",
    title: "Conditions générales d'utilisation",
    intro: "En créant un compte ou en utilisant Citéame, vous acceptez ces conditions. Si vous n'êtes pas d'accord, n'utilisez pas la plateforme.",
    s1Title: "1. Qu'est-ce que Citéame",
    s1Before:
      "Citéame est un logiciel qui permet aux professionnels de santé de gérer leur agenda : une page de prise de rendez-vous, des rappels, une assistante dotée d'intelligence artificielle qui traite les questions administratives sur WhatsApp et un tableau de bord avec des statistiques. Citéame ",
    s1Strong: "ne fournit pas de services de santé",
    s1After: " et ne remplace pas le jugement du professionnel.",
    s2Title: "2. Comptes et accès",
    s2Items: [
      "Tout professionnel peut créer un compte, mais il ne peut utiliser la plateforme qu'une fois son abonnement payé et activé par Citéame.",
      "Si l'abonnement expire, la page n'accepte plus de réservations et l'assistante est mise en pause. Les données sont conservées et le professionnel peut les télécharger.",
      "Vous êtes responsable de garder votre mot de passe secret et des actions des utilisateurs que vous ajoutez à votre cabinet.",
    ],
    s3Title: "3. Paiements",
    s3Text:
      "Les abonnements se paient au mois ou pour la période choisie, d'avance. Il n'y a pas d'engagement de durée : si vous ne renouvelez pas, le service est mis en pause à l'échéance.",
    s4Title: "4. Responsabilités du professionnel",
    s4Items: [
      "Obtenir l'autorisation de ses patients pour traiter leurs données lorsqu'il les enregistre directement.",
      "Ne pas utiliser les notes de Citéame pour conserver des dossiers médicaux ou des diagnostics.",
      "Examiner les conversations que l'assistante lui transmet, en particulier celles signalées comme urgentes ou comme questions médicales.",
      "Tenir à jour ses horaires, ses tarifs et ses coordonnées, car l'assistante répond avec ces informations.",
    ],
    s5Title: "5. L'assistante dotée d'intelligence artificielle",
    s5Text:
      "L'assistante ne traite que des questions administratives. Face à des questions médicales ou à des signes d'urgence, elle répond par des messages prédéfinis qui renvoient vers le professionnel ou vers la ligne d'urgence 123. Elle peut commettre des erreurs sur les questions administratives ; le professionnel peut reprendre n'importe quelle conversation à tout moment.",
    s6Title: "6. Disponibilité",
    s6Text:
      "Nous faisons en sorte que Citéame soit toujours disponible, mais des interruptions peuvent survenir pour cause de maintenance ou de défaillance de tiers (par exemple, WhatsApp). Nous effectuons des sauvegardes quotidiennes pour protéger les informations.",
    s7Title: "7. Données personnelles",
    s7Before: "Le traitement des données est régi par la ",
    s7Link: "Politique de traitement des données",
    s7After: ".",
    s8Title: "8. Contact",
    s8Before: "Écrivez-nous à ",
    s8After: ". Ces conditions sont régies par les lois de la Colombie.",
  },
};

export default fr;
