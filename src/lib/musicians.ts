// Instrumentos de un torneo de músicos (openspec: add-musician-tournaments, ADR 0090). Puro: lo usan el formulario, los servicios y los
// esquemas. La lista es la misma que el CHECK de la migración 0120.

export const INSTRUMENTS = ["guitar", "bass", "drums", "keyboards", "vocals"] as const;
export type Instrument = (typeof INSTRUMENTS)[number];

/**
 * Nombres de instrumento de MusicBrainz que cuentan para cada uno. Es una tabla y no una búsqueda por texto: «bass» también está en
 * `bassoon` y en `bass trombone`. Los coros no hacen cantante a quien toca otro instrumento.
 */
export const INSTRUMENT_NAMES: Record<Instrument, readonly string[]> = {
  guitar: [
    "guitar",
    "guitars",
    "electric guitar",
    "acoustic guitar",
    "lead guitar",
    "rhythm guitar",
    "classical guitar",
    "spanish acoustic guitar",
    "12 string guitar",
    "slide guitar",
    "steel guitar",
    "pedal steel guitar",
    "lap steel guitar",
    "electric lap steel guitar",
    "resonator guitar",
    "baritone guitar",
    "guitar family",
  ],
  bass: ["bass", "bass guitar", "electric bass guitar", "acoustic bass guitar", "double bass", "fretless bass", "electric upright bass"],
  drums: ["drums (drum set)", "drum set", "drums", "drum", "electronic drum set"],
  keyboards: [
    "keyboard",
    "keyboards",
    "piano",
    "grand piano",
    "upright piano",
    "electric piano",
    "rhodes piano",
    "wurlitzer electric piano",
    "organ",
    "hammond organ",
    "pipe organ",
    "electronic organ",
    "synthesizer",
    "analog synthesizer",
    "bass synthesizer",
    "moog",
    "minimoog",
    "mellotron",
    "clavinet",
    "harpsichord",
  ],
  vocals: ["lead vocals"],
};

const BY_NAME = new Map(INSTRUMENTS.flatMap((instrument) => INSTRUMENT_NAMES[instrument].map((name) => [name, instrument] as const)));

/** El instrumento de un nombre de MusicBrainz; `null` si no es ninguno de los que tienen torneo. */
export function instrumentOf(name: string): Instrument | null {
  return BY_NAME.get(name.trim().toLowerCase()) ?? null;
}

/**
 * Con qué palabra se nombra a los participantes: el instrumento en un torneo de músicos («16 guitarristas») y, si no, su tipo. Es la
 * clave de los textos que describen un torneo.
 */
export function participantKind<T extends string>(entityType: T, instrument: Instrument | null | undefined): T | Instrument {
  return instrument ?? entityType;
}
