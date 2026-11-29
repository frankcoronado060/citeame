/** Correos automáticos y páginas para recuperar la contraseña (español, idioma base). */
const es = {
  forgotLink: "¿Olvidaste tu contraseña?",
  request: {
    metaTitle: "Recuperar contraseña",
    title: "Recupera tu contraseña",
    subtitle: "Escribe el correo con el que te registraste y te enviamos un link para crear una nueva.",
    email: "Correo",
    submit: "Enviarme el link",
    sending: "Enviando…",
    sent: "Si ese correo tiene una cuenta en Citéame, te llegará un link en unos minutos. Revisa también la carpeta de spam.",
    invalidEmail: "Escribe un correo válido",
    tooMany: "Pediste muchos links seguidos. Espera un rato e intenta de nuevo.",
    noEmailService: "En este momento no podemos enviar correos. Escríbenos y te ayudamos a recuperar el acceso.",
    backToLogin: "Volver a ingresar",
  },
  reset: {
    metaTitle: "Nueva contraseña",
    title: "Crea una contraseña nueva",
    subtitle: "Al guardarla se cierra la sesión en los demás dispositivos.",
    password: "Contraseña nueva",
    confirm: "Repite la contraseña",
    submit: "Guardar contraseña",
    min: "Mínimo 8 caracteres",
    mismatch: "Las contraseñas no coinciden",
    invalid: "Este link ya no sirve: venció o ya se usó. Pide uno nuevo.",
    done: "Listo, tu contraseña quedó cambiada. Ingresa con la nueva.",
    requestAgain: "Pedir otro link",
  },
  resetMail: {
    subject: "Recupera tu contraseña de Citéame",
    hello: (name: string) => `Hola, ${name}:`,
    body: "Recibimos una solicitud para cambiar la contraseña de tu cuenta de Citéame. Toca el botón para crear una nueva. El link vence en 1 hora y sirve una sola vez.",
    button: "Crear contraseña nueva",
    ignore: "Si no fuiste tú, ignora este correo: tu contraseña sigue igual.",
  },
  welcomeMail: {
    subject: "Bienvenido a Citéame",
    hello: (name: string) => `Hola, ${name}:`,
    body: "Tu consultorio ya está creado. Para empezar a recibir citas, activa tu plan desde tu panel.",
    button: "Ir a mi panel",
  },
  activatedMail: {
    subject: "Tu cuenta de Citéame está activa",
    hello: (name: string) => `Hola, ${name}:`,
    body: (until: string) => `Recibimos tu pago. Tu cuenta está activa hasta el ${until}. Tu página ya recibe citas y Ceci ya puede atender a tus pacientes.`,
    button: "Ir a mi panel",
  },
  footer: "Citéame · La secretaria que no deja huecos",
};

export default es;
