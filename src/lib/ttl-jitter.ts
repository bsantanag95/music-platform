/**
 * TTL con jitter DETERMINISTA para los refrescos del catálogo (discografía, perfil de artista, conciertos, "Sobre el
 * género"). Los datos que se ingieren juntos (una importación, el calendario de lanzamientos, una visita que trae a todos
 * los integrantes) vencerían juntos y llenarían a la vez la cola de MusicBrainz o Wikimedia. El jitter reparte esos
 * vencimientos.
 *
 * Determinista (derivado de la clave de la entidad) y no al azar: el mismo artista vence siempre en el mismo punto, así
 * que la decisión "¿hay que refrescar?" no cambia entre visitas ni entre la comprobación previa y la que se repite bajo el
 * candado. Solo ADELANTA el vencimiento (hasta `ratio` del TTL): un dato nunca queda más viejo que el TTL nominal.
 */

/** Fracción máxima del TTL en que se adelanta el refresco de una entidad. */
export const REFRESH_JITTER = 0.1;

/** Fracción estable en [0, 1) para una clave (FNV-1a de 32 bits). */
export function stableFraction(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) / 2 ** 32;
}

/** El TTL de la entidad `key`: entre `ttlMs × (1 − ratio)` y `ttlMs`. Sin clave, el TTL nominal. */
export function jitteredTtl(ttlMs: number, key: string | undefined, ratio = REFRESH_JITTER): number {
  if (!key) return ttlMs;
  return ttlMs * (1 - ratio * stableFraction(key));
}
