import type es from "./es";

const fr: typeof es = {
  forgotLink: "Mot de passe oublié ?",
  request: {
    metaTitle: "Réinitialiser le mot de passe",
    title: "Réinitialisez votre mot de passe",
    subtitle: "Saisissez l'e-mail utilisé à l'inscription et nous vous enverrons un lien pour en créer un nouveau.",
    email: "E-mail",
    submit: "M'envoyer le lien",
    sending: "Envoi…",
    sent: "Si cet e-mail correspond à un compte Citéame, vous recevrez un lien dans quelques minutes. Vérifiez aussi vos spams.",
    invalidEmail: "Saisissez un e-mail valide",
    tooMany: "Vous avez demandé trop de liens d'affilée. Patientez un peu et réessayez.",
    noEmailService: "Nous ne pouvons pas envoyer d'e-mails pour le moment. Écrivez-nous et nous vous aiderons à récupérer l'accès.",
    backToLogin: "Retour à la connexion",
  },
  reset: {
    metaTitle: "Nouveau mot de passe",
    title: "Créez un nouveau mot de passe",
    subtitle: "En l'enregistrant, vous serez déconnecté de vos autres appareils.",
    password: "Nouveau mot de passe",
    confirm: "Répétez le mot de passe",
    submit: "Enregistrer le mot de passe",
    min: "8 caractères minimum",
    mismatch: "Les mots de passe ne correspondent pas",
    invalid: "Ce lien ne fonctionne plus : il a expiré ou a déjà été utilisé. Demandez-en un nouveau.",
    done: "C'est fait, votre mot de passe a été modifié. Connectez-vous avec le nouveau.",
    requestAgain: "Demander un autre lien",
  },
  resetMail: {
    subject: "Réinitialisez votre mot de passe Citéame",
    hello: (name: string) => `Bonjour ${name},`,
    body: "Nous avons reçu une demande de changement du mot de passe de votre compte Citéame. Touchez le bouton pour en créer un nouveau. Le lien expire dans 1 heure et ne fonctionne qu'une fois.",
    button: "Créer un nouveau mot de passe",
    ignore: "Si ce n'était pas vous, ignorez cet e-mail : votre mot de passe reste inchangé.",
  },
  welcomeMail: {
    subject: "Bienvenue sur Citéame",
    hello: (name: string) => `Bonjour ${name},`,
    body: "Votre cabinet est créé. Pour commencer à recevoir des rendez-vous, activez votre abonnement depuis votre tableau de bord.",
    button: "Aller à mon tableau de bord",
  },
  activatedMail: {
    subject: "Votre compte Citéame est actif",
    hello: (name: string) => `Bonjour ${name},`,
    body: (until: string) => `Nous avons reçu votre paiement. Votre compte est actif jusqu'au ${until}. Votre page accepte désormais les rendez-vous et Ceci peut répondre à vos patients.`,
    button: "Aller à mon tableau de bord",
  },
  footer: "Citéame · La secrétaire qui ne laisse aucun trou",
};

export default fr;
