import type { Locale } from "@/i18n/config";
import { normalize } from "./fixed-messages";

/**
 * Adivina el idioma de un mensaje de WhatsApp (español, inglés o francés) con palabras frecuentes.
 * Devuelve null si el mensaje es muy corto o ambiguo ("ok", "8:30", "ACEPTO"): en ese caso se
 * sigue usando el idioma que ya traía la conversación.
 */
const WORDS: Record<Locale, string[]> = {
  es: ["hola", "buenas", "buenos", "dias", "tardes", "quiero", "quisiera", "cita", "gracias", "por", "favor", "para", "puedo", "tiene", "cuanto", "cuando", "donde", "manana", "necesito", "doctor", "doctora", "consulta", "como", "esta", "estoy", "que", "una", "con", "mi", "me", "el", "la", "de", "y", "si", "no", "hay", "precio", "vale", "cuesta", "cambiar", "cancelar", "soy", "llamo"],
  en: ["hello", "hi", "hey", "good", "morning", "afternoon", "want", "would", "like", "appointment", "thanks", "thank", "you", "please", "can", "could", "how", "much", "when", "where", "tomorrow", "need", "the", "is", "are", "my", "for", "with", "and", "what", "do", "does", "price", "cost", "change", "cancel", "book", "available", "name", "am", "i'm"],
  fr: ["bonjour", "bonsoir", "salut", "merci", "je", "voudrais", "veux", "rendez", "vous", "rdv", "s'il", "plait", "pouvez", "combien", "quand", "ou", "demain", "besoin", "le", "les", "est", "suis", "mon", "ma", "pour", "avec", "et", "quel", "quelle", "prix", "coute", "changer", "annuler", "reserver", "disponible", "appelle", "medecin", "docteur", "c'est", "j'ai"],
};

export function detectLanguage(text: string): Locale | null {
  const tokens = normalize(text)
    .replace(/[^a-z'\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length < 2) return null;
  const score: Record<Locale, number> = { es: 0, en: 0, fr: 0 };
  for (const tok of tokens) for (const l of Object.keys(WORDS) as Locale[]) if (WORDS[l].includes(tok)) score[l]++;
  const ranked = (Object.keys(score) as Locale[]).sort((a, b) => score[b] - score[a]);
  const [best, second] = ranked;
  if (score[best] < 2 || score[best] === score[second]) return null;
  return best;
}
