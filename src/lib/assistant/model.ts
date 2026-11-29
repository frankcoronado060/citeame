/**
 * Modelo de Ceci (pacientes y doctor). Se cambia con CITEAME_AI_MODEL en .env.local.
 * Haiku 5.5 por costo (unos 6.000 COP al mes por doctor frente a ~240.000 con Opus).
 * Si en el piloto falla en algo importante, subir a "claude-sonnet-5-5".
 */
export const DEFAULT_AI_MODEL = "claude-haiku-5-5";
export const AI_MODEL = process.env.CITEAME_AI_MODEL || DEFAULT_AI_MODEL;

/** Modelos con respaldo automático en el servidor si el principal rechaza. Haiku 5.5 no lo tiene. */
export const SUPPORTS_FALLBACK = /^claude-(opus-5-5|opus-5|sonnet-5-5|fable-5-[12])$/.test(AI_MODEL);
