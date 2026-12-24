// Generador del catálogo sintético de las pruebas de carga (change add-load-tests). Funciones puras: mismo tamaño y misma
// semilla → mismos nombres, mismos MBID y mismas valoraciones, así dos corridas comparan lo mismo.

export type LoadScale = "s" | "m";

export interface ScaleSpec {
  artists: number;
  releaseGroupsPerArtist: number;
  tracksPerReleaseGroup: number;
  users: number;
  ratingsPerUser: number;
  favoritesPerUser: number;
  listsWithItems: number;
  itemsPerList: number;
  brackets: number;
}

export const SCALES: Record<LoadScale, ScaleSpec> = {
  s: { artists: 500, releaseGroupsPerArtist: 10, tracksPerReleaseGroup: 10, users: 200, ratingsPerUser: 100, favoritesPerUser: 10, listsWithItems: 100, itemsPerList: 10, brackets: 5 },
  m: { artists: 3000, releaseGroupsPerArtist: 10, tracksPerReleaseGroup: 10, users: 1000, ratingsPerUser: 150, favoritesPerUser: 15, listsWithItems: 500, itemsPerList: 15, brackets: 10 },
};

export function parseScale(value: string | undefined): LoadScale {
  if (value === undefined || value === "") return "m";
  if (value === "s" || value === "m") return value;
  throw new Error(`LOAD_SCALE debe ser "s" o "m" (llegó "${value}")`);
}

/** Prefijo de los MBID sintéticos: reconocible a simple vista y ajeno a cualquier MBID real de MusicBrainz. */
export const MBID_PREFIX = "10ad0000";
/** Prefijo de los usernames sintéticos. */
export const USERNAME_PREFIX = "load_";
/** Contraseña de todas las personas sintéticas. Solo vale en la base desechable `…loadtest…`, que la guarda exige. */
export const LOAD_PASSWORD = "carga-de-prueba-123";

export type MbidKind = "artist" | "release-group" | "release" | "recording";
export type RowKind = MbidKind | "user" | "list";
const KIND_CODE: Record<RowKind, string> = { artist: "a", "release-group": "b", release: "c", recording: "d", user: "e", list: "f" };

/** MBID sintético: `10ad0000-000<k>-4000-8000-<n en 12 dígitos hex>`, con la versión y variante de un UUID v4. */
export function syntheticMbid(kind: MbidKind, index: number): string {
  return `${MBID_PREFIX}-000${KIND_CODE[kind]}-4000-8000-${index.toString(16).padStart(12, "0")}`;
}

/** Id interno (PK) sintético: como el MBID pero con `100<k>` en el segundo grupo, para que no coincidan nunca. */
export function syntheticId(kind: RowKind, index: number): string {
  return `${MBID_PREFIX}-100${KIND_CODE[kind]}-4000-8000-${index.toString(16).padStart(12, "0")}`;
}

/** PRNG mulberry32: rápido, determinista y suficiente para elegir datos de prueba. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(random: () => number, maxExclusive: number): number {
  return Math.floor(random() * maxExclusive);
}

// Sílabas para nombres legibles y buscables: las sugerencias y la búsqueda encuentran coincidencias locales con prefijos
// de 2–4 letras, como en una base poblada.
const SYLLABLES = ["ka", "lo", "mi", "ra", "ten", "vo", "su", "del", "na", "ri", "zor", "pa", "ve", "lin", "mo", "ta", "bel", "cor", "du", "fen", "gal", "ho", "jun", "ler"];
const NOUNS = ["Noche", "Río", "Fuego", "Cielo", "Ruta", "Sombra", "Luz", "Viento", "Mar", "Piedra", "Eco", "Niebla", "Ciudad", "Tierra", "Sueño", "Reloj"];
const ADJECTIVES = ["Azul", "Lejano", "Eterno", "Roto", "Dorado", "Quieto", "Salvaje", "Nuevo", "Último", "Frío", "Hondo", "Claro"];

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function word(random: () => number, syllables: number): string {
  let out = "";
  for (let i = 0; i < syllables; i++) out += SYLLABLES[randomInt(random, SYLLABLES.length)];
  return out;
}

/** Nombre de artista: una o dos palabras inventadas, más el índice para que sea único sin depender del azar. */
export function artistName(random: () => number, index: number): string {
  const first = capitalize(word(random, 2 + randomInt(random, 2)));
  const second = random() < 0.5 ? ` ${capitalize(word(random, 2))}` : "";
  return `${first}${second} ${index + 1}`;
}

/** Título de disco o canción: «Sustantivo Adjetivo» y, a veces, una palabra inventada. */
export function workTitle(random: () => number): string {
  const noun = NOUNS[randomInt(random, NOUNS.length)]!;
  const adjective = ADJECTIVES[randomInt(random, ADJECTIVES.length)]!;
  return random() < 0.3 ? `${noun} ${adjective} ${capitalize(word(random, 2))}` : `${noun} ${adjective}`;
}

/** Estrellas válidas para el CHECK de `rating` (pasos de 0.5 entre 0.5 y 5), sesgadas hacia el centro como las reales. */
export function stars(random: () => number): number {
  const steps = 1 + Math.round(((random() + random() + random()) / 3) * 9);
  return steps / 2;
}

/** Elige `count` índices distintos de `[0, total)`, en orden de aparición. */
export function pickDistinct(random: () => number, total: number, count: number): number[] {
  const chosen = new Set<number>();
  const limit = Math.min(count, total);
  while (chosen.size < limit) chosen.add(randomInt(random, total));
  return [...chosen];
}
