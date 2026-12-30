// Listas cerradas de los duelos (openspec: add-tournaments-phase1, ADR 0082). Los `CHECK` de
// drizzle/0112_duels.sql repiten estas listas: un valor nuevo va también en una migración nueva.

/** Tipos de entidad que se pueden enfrentar en un duelo (los mismos objetivos sociales del catálogo). */
export const DUEL_ENTITY_TYPES = ["artist", "release-group", "recording"] as const;
export type DuelEntityType = (typeof DUEL_ENTITY_TYPES)[number];

/** Tipo de duelo: el enfrentamiento directo de un par, un partido de liga (0116, ADR 0085) o un cruce de un torneo en vivo (0117, ADR 0086). Los dos últimos, con ventana de voto. */
export const DUEL_KINDS = ["direct", "league", "live"] as const;
export type DuelKind = (typeof DUEL_KINDS)[number];

/** Lado de un duelo: `a` y `b` siguen la forma canónica del par (`a_ref < b_ref`), no el orden de creación. */
export const DUEL_SIDES = ["a", "b"] as const;
export type DuelSide = (typeof DUEL_SIDES)[number];

/** Columnas de `duel` de cada lado según el tipo de entidad (claves de drizzle). */
export const DUEL_SIDE_COLUMNS = {
  artist: { a: "aArtistId", b: "bArtistId" },
  "release-group": { a: "aReleaseGroupId", b: "bReleaseGroupId" },
  recording: { a: "aRecordingId", b: "bRecordingId" },
} as const satisfies Record<DuelEntityType, Record<DuelSide, string>>;

export function isDuelSide(value: unknown): value is DuelSide {
  return value === "a" || value === "b";
}

/** Límites por cuenta (compartidos entre instancias, `consumeAuthAttempt`). */
export const DUEL_LIMITS = {
  create: { max: 30, windowMs: 24 * 60 * 60_000 },
  vote: { max: 300, windowMs: 60 * 60_000 },
  comment: { max: 30, windowMs: 60 * 60_000 },
} as const;

/**
 * Forma canónica del par: el id menor va en `a`. Postgres compara `uuid` byte a byte, que coincide con el orden de la
 * cadena hexadecimal en minúsculas; el `CHECK (a_ref < b_ref)` de la base lo confirma.
 */
export function canonicalPair(first: string, second: string): [string, string] {
  const x = first.toLowerCase();
  const y = second.toLowerCase();
  return x < y ? [x, y] : [y, x];
}

/**
 * Reparto de un duelo, solo para quien votó (ADR 0082) o, con `revealed`, para todos (partido de liga cerrado, ADR 0085). Los
 * porcentajes suman 100.
 */
export function duelResults(votesA: number, votesB: number, viewerSide: DuelSide | null, revealed = false) {
  if (!viewerSide && !revealed) return null;
  const total = votesA + votesB;
  const percentA = total === 0 ? 50 : Math.round((votesA / total) * 100);
  return { a: { votes: votesA, percent: percentA }, b: { votes: votesB, percent: 100 - percentA } };
}

/**
 * Color estable de un lado sin imagen, derivado del id: el mismo en todos sus duelos y en la imagen para compartir. Con 30 % de
 * luminosidad las iniciales en blanco llegan a 4,5:1 en cualquier tono (el amarillo es el peor caso, 4,7:1).
 */
export function duelSideColor(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `hsl(${hash % 360} 55% 30%)`;
}

/**
 * Si la imagen de un lado se pinta como foto (llena el lado, con crédito) y no como carátula (a su tamaño de miniatura). Solo un
 * artista con foto, o sin imagen alguna, es «foto»; su carátula de respaldo (add-artist-portrait-fallback) va como la de un disco.
 */
export function isPhotoSide(entityType: DuelEntityType, imageKind: "photo" | "cover"): boolean {
  return entityType === "artist" && imageKind !== "cover";
}

/** Iniciales de un nombre (hasta dos letras), para el lado sin imagen. */
export function nameInitials(name: string): string {
  const words = name.trim().split(/\s+/u).filter((word) => /[\p{L}\p{N}]/u.test(word));
  const letters = words.length > 1 ? [words[0]!, words[words.length - 1]!] : words.slice(0, 1);
  const initials = letters.map((word) => Array.from(word.replace(/^[^\p{L}\p{N}]+/u, ""))[0] ?? "").join("");
  return initials.toLocaleUpperCase() || "?";
}
