import { normalizeSearchText } from "@/services/catalog/search/normalize";
import { FAMILY_KEYS, isFamilyKey, type FamilyKey } from "./families";
import { capitalize, genreDisplayName, type GenreLocale } from "./names";

// Página de géneros de la A a la Z (openspec: redesign-explore-cross-phase3, capability `genre-index`): letras, orden, búsqueda y filtro. Módulo
// puro: los géneros vienen de `genre-index.ts`.

export interface IndexedGenre {
  slug: string;
  name: string;
  nameEs: string | null;
  families: readonly FamilyKey[];
  /** Un álbum o un artista, propio o de un descendiente. */
  hasMusic: boolean;
}

/** Género listo para mostrar. */
export interface GenreEntry {
  slug: string;
  label: string;
  /** Segundo nombre: el de MusicBrainz si otro género se ve igual, o el del otro idioma si la búsqueda coincidió con él. */
  detail: string | null;
  hasMusic: boolean;
}

export interface LetterGroup {
  letter: string;
  genres: GenreEntry[];
}

export const GENRE_INDEX_QUERY_MAX = 60;
/** Resultados que se muestran. Una palabra completa trae menos de 100; solo un fragmento como «a» llega a más de mil. */
export const GENRE_INDEX_RESULTS_MAX = 200;
export const LETTERS: readonly string[] = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
/** Grupo de los nombres que no empiezan por una letra de la A a la Z. */
export const OTHER_LETTER = "#";

export interface GenreIndexParams {
  q: string;
  family: FamilyKey | null;
}

type RawParam = string | string[] | undefined;
const first = (value: RawParam): string => (Array.isArray(value) ? value[0] : value) ?? "";

/** Lectura tolerante: la dirección se comparte y ningún valor debe romper la página. */
export function parseGenreIndexParams(raw: { q?: RawParam; familia?: RawParam }): GenreIndexParams {
  const family = first(raw.familia).trim().toLowerCase();
  return { q: first(raw.q).trim().slice(0, GENRE_INDEX_QUERY_MAX).trim(), family: isFamilyKey(family) ? family : null };
}

/** Texto comparable. `\p{Lm}` son signos como la ʻokina de «ʻōteʻa», que Unicode cuenta como letras. */
const comparable = (text: string): string => normalizeSearchText(text.replace(/\p{Lm}/gu, ""));

export function initialOf(label: string): string {
  const letter = comparable(label).charAt(0).toUpperCase();
  return LETTERS.includes(letter) ? letter : OTHER_LETTER;
}

const byLabel = (locale: GenreLocale) => {
  const collator = new Intl.Collator(locale);
  // Cada nombre se compara muchas veces al ordenar.
  const keys = new Map<string, string>();
  const keyOf = (label: string) => {
    const known = keys.get(label) ?? comparable(label);
    keys.set(label, known);
    return known;
  };
  return (a: { slug: string; label: string }, b: { slug: string; label: string }) =>
    collator.compare(keyOf(a.label), keyOf(b.label)) || collator.compare(a.label, b.label) || a.slug.localeCompare(b.slug);
};

/** Nombre a mostrar de cada género; los que se ven igual llevan además el de MusicBrainz. */
function toEntries(genres: readonly IndexedGenre[], locale: GenreLocale): GenreEntry[] {
  const labelled = genres.map((g) => ({ g, label: capitalize(genreDisplayName(g, locale), locale) }));
  const seen = new Map<string, number>();
  for (const { label } of labelled) seen.set(label, (seen.get(label) ?? 0) + 1);
  return labelled.map(({ g, label }) => ({ slug: g.slug, label, detail: seen.get(label)! > 1 ? g.name : null, hasMusic: g.hasMusic }));
}

const inFamily = (family: FamilyKey | null) => (g: IndexedGenre) => family === null || g.families.includes(family);

/** Los géneros con música por inicial, de la A a la Z y «#» al final. */
export function groupByLetter(genres: readonly IndexedGenre[], locale: GenreLocale, family: FamilyKey | null = null): LetterGroup[] {
  const groups = new Map<string, GenreEntry[]>();
  for (const entry of toEntries(genres.filter((g) => g.hasMusic && inFamily(family)(g)), locale)) {
    const letter = initialOf(entry.label);
    groups.set(letter, [...(groups.get(letter) ?? []), entry]);
  }
  return [...LETTERS, OTHER_LETTER].flatMap((letter) => {
    const found = groups.get(letter);
    return found ? [{ letter, genres: found.sort(byLabel(locale)) }] : [];
  });
}

/** 0 exacto, 1 empieza por el texto, 2 lo contiene; `null` = no coincide. */
function matchRank(name: string | null, wanted: string): number | null {
  const text = name === null ? "" : comparable(name);
  if (!text.includes(wanted)) return null;
  return text === wanted ? 0 : text.startsWith(wanted) ? 1 : 2;
}

/** Busca en los dos idiomas, también entre los que no tienen música. */
export function searchGenreIndex(genres: readonly IndexedGenre[], query: string, locale: GenreLocale, family: FamilyKey | null = null): GenreEntry[] {
  const wanted = comparable(query);
  if (!wanted) return [];
  const matches = genres.filter(inFamily(family)).flatMap((g) => {
    const ranks = [g.name, g.nameEs].flatMap((name) => matchRank(name, wanted) ?? []);
    return ranks.length > 0 ? [{ g, rank: Math.min(...ranks) }] : [];
  });
  const compare = byLabel(locale);
  return toEntries(matches.map(({ g }) => g), locale)
    .map((entry, i) => {
      const { g, rank } = matches[i]!;
      const shown = genreDisplayName(g, locale);
      const other = locale === "es" ? g.name : g.nameEs;
      // Sin esto, buscar «progressive» y ver «Rock progresivo» no se entiende.
      const detail = matchRank(shown, wanted) === null && other ? other : entry.detail;
      return { entry: { ...entry, detail }, rank };
    })
    .sort((a, b) => a.rank - b.rank || compare(a.entry, b.entry))
    .map(({ entry }) => entry);
}

/** Géneros con música de una familia. */
export const countWithMusic = (genres: readonly IndexedGenre[], family: FamilyKey | null = null): number =>
  genres.filter((g) => g.hasMusic && inFamily(family)(g)).length;

/** Familias con algún género con música, en el orden de la interfaz. */
export function familiesWithMusic(genres: readonly IndexedGenre[]): FamilyKey[] {
  const found = new Set(genres.filter((g) => g.hasMusic).flatMap((g) => g.families));
  return FAMILY_KEYS.filter((key) => found.has(key));
}
