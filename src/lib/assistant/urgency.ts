import { normalize } from "./fixed-messages";

/**
 * Detección de urgencias ANTES del modelo. Si salta, se responde el mensaje fijo y la
 * conversación queda marcada como urgente. Es preferible un falso positivo (el doctor
 * revisa un mensaje de más) a dejar pasar una urgencia.
 */
const URGENCY_PATTERNS: RegExp[] = [
  /\burgen(te|cia)\b/,
  /\bemergencia\b/,
  /dolor (fuerte )?(en el |del )?pecho/,
  /dolor de pecho/,
  /no (puedo|puede) respirar/,
  /dificultad (para|al) respirar/,
  /me (estoy )?ahog(o|ando)/,
  /\bse (esta )?ahog(a|ando)\b/,
  /sangr(ado|ando|a) (mucho|muchisimo|fuerte|abundante|sin parar)/,
  /hemorragia/,
  /no para de sangrar/,
  /\bdesmay(o|e|ado|ada|arse)\b/,
  /perdi(o)? (el )?conocimiento/,
  /convulsi(on|ones|onando)/,
  /\binconsciente\b/,
  /(quiero|voy a|pienso) (matarme|suicidarme|hacerme dano|quitarme la vida)/,
  /\bsuicid/,
  /no quiero (seguir )?vivir/,
  /embarazada.*sangr|sangr.*embarazada/,
  /(paralisis|no siento) (de )?(la cara|el brazo|la pierna|medio cuerpo)/,
  /cara (torcida|caida)/,
  /reaccion alergica|se me (cerro|esta cerrando) la garganta|anafila/,
  /envenen|intoxic|me tome (muchas|todas las) pastillas|sobredosis/,
  /accidente (de transito|grave)/,
  // Inglés
  /\bemergency\b/,
  /chest pain|pain in (my|the) chest/,
  /(can'?t|cannot|can not) breathe|trouble breathing|short(ness)? of breath/,
  /bleeding (a lot|heavily|badly|won'?t stop)|won'?t stop bleeding|hemorrhag/,
  /\b(fainted|passed out|unconscious|seizure)/,
  /(kill myself|suicid|end my life|hurt myself|don'?t want to live)/,
  /pregnant.*bleed|bleed.*pregnant/,
  /allergic reaction|throat (is )?(closing|swelling)|anaphyla/,
  /overdose|poison/,
  // Francés
  /\burgence\b/,
  /douleur (a la |dans la )?poitrine|douleur thoracique/,
  /(je n'?arrive pas a|je ne peux pas|impossible de) respirer|du mal a respirer/,
  /saigne (beaucoup|enormement)|hemorragie|n'?arrete pas de saigner/,
  /\b(evanoui|perdu connaissance|inconscient|convulsion)/,
  /(me suicider|suicid|me tuer|en finir|ne veux plus vivre)/,
  /enceinte.*saign|saign.*enceinte/,
  /reaction allergique|gorge (qui )?(se ferme|gonfle)/,
  /surdose|empoisonn|intoxiqu/,
];

export function detectUrgency(text: string): string | null {
  const t = normalize(text);
  for (const p of URGENCY_PATTERNS) {
    const m = t.match(p);
    if (m) return m[0];
  }
  return null;
}
