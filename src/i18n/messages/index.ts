import type { Locale } from "../config";
import adminEn from "./admin/en";
import adminEs from "./admin/es";
import adminFr from "./admin/fr";
import authEn from "./auth/en";
import authEs from "./auth/es";
import authFr from "./auth/fr";
import ceciEn from "./ceci/en";
import ceciEs from "./ceci/es";
import ceciFr from "./ceci/fr";
import commonEn from "./common/en";
import commonEs from "./common/es";
import commonFr from "./common/fr";
import emailEn from "./email/en";
import emailEs from "./email/es";
import emailFr from "./email/fr";
import landingEn from "./landing/en";
import landingEs from "./landing/es";
import landingFr from "./landing/fr";
import legalEn from "./legal/en";
import legalEs from "./legal/es";
import legalFr from "./legal/fr";
import panelEn from "./panel/en";
import panelEs from "./panel/es";
import panelFr from "./panel/fr";
import patientEn from "./patient/en";
import patientEs from "./patient/es";
import patientFr from "./patient/fr";
import settingsEn from "./settings/en";
import settingsEs from "./settings/es";
import settingsFr from "./settings/fr";

/**
 * Todos los textos, por idioma y por sección:
 * common (compartidos), landing (inicio y precios), legal (privacidad y términos),
 * patient (página del doctor, reservar, link de la cita), auth (registro, ingreso, activación y pago),
 * panel (panel del doctor), settings (Mi página, Galería, Ajustes), admin (panel de Citéame),
 * ceci (mensajes fijos de la asistente), email (correos y recuperar contraseña).
 */
const es = {
  common: commonEs,
  landing: landingEs,
  legal: legalEs,
  patient: patientEs,
  auth: authEs,
  panel: panelEs,
  settings: settingsEs,
  admin: adminEs,
  ceci: ceciEs,
  email: emailEs,
};

export type Messages = typeof es;

export const messages: Record<Locale, Messages> = {
  es,
  en: { common: commonEn, landing: landingEn, legal: legalEn, patient: patientEn, auth: authEn, panel: panelEn, settings: settingsEn, admin: adminEn, ceci: ceciEn, email: emailEn },
  fr: { common: commonFr, landing: landingFr, legal: legalFr, patient: patientFr, auth: authFr, panel: panelFr, settings: settingsFr, admin: adminFr, ceci: ceciFr, email: emailFr },
};
