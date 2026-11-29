import type es from "./es";

const en: typeof es = {
  forgotLink: "Forgot your password?",
  request: {
    metaTitle: "Reset password",
    title: "Reset your password",
    subtitle: "Enter the email you signed up with and we'll send you a link to create a new one.",
    email: "Email",
    submit: "Send me the link",
    sending: "Sending…",
    sent: "If that email has a Citéame account, you'll get a link in a few minutes. Check your spam folder too.",
    invalidEmail: "Enter a valid email",
    tooMany: "You requested too many links in a row. Wait a bit and try again.",
    noEmailService: "We can't send emails right now. Write to us and we'll help you get back in.",
    backToLogin: "Back to log in",
  },
  reset: {
    metaTitle: "New password",
    title: "Create a new password",
    subtitle: "Saving it will log you out on your other devices.",
    password: "New password",
    confirm: "Repeat the password",
    submit: "Save password",
    min: "At least 8 characters",
    mismatch: "Passwords don't match",
    invalid: "This link no longer works: it expired or was already used. Request a new one.",
    done: "Done, your password was changed. Log in with the new one.",
    requestAgain: "Request another link",
  },
  resetMail: {
    subject: "Reset your Citéame password",
    hello: (name: string) => `Hi ${name},`,
    body: "We received a request to change the password of your Citéame account. Tap the button to create a new one. The link expires in 1 hour and works only once.",
    button: "Create new password",
    ignore: "If this wasn't you, ignore this email: your password stays the same.",
  },
  welcomeMail: {
    subject: "Welcome to Citéame",
    hello: (name: string) => `Hi ${name},`,
    body: "Your practice is set up. To start receiving appointments, activate your plan from your dashboard.",
    button: "Go to my dashboard",
  },
  activatedMail: {
    subject: "Your Citéame account is active",
    hello: (name: string) => `Hi ${name},`,
    body: (until: string) => `We received your payment. Your account is active until ${until}. Your page is now taking bookings and Ceci can assist your patients.`,
    button: "Go to my dashboard",
  },
  footer: "Citéame · The assistant that leaves no gaps",
};

export default en;
