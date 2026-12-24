// Portada de la página de artista (openspec: modernize-artist-page-phase1, design «Fondo de la portada»): el fondo sale
// siempre de las carátulas de la discografía principal y el retrato de la foto, con respaldos. Funciones puras: el
// componente `ArtistStage` solo pinta lo que deciden.

/** Carátula de un disco de la discografía principal, en miniatura de 250 px. */
export interface StageCover {
  id: string;
  title: string;
  year: number | null;
  thumbUrl: string;
}

export type StageMode = "wall" | "fan" | "none";

/** Desde cuántas carátulas el fondo es un muro: con menos, un muro de 9 columnas repetiría discos en la misma fila. */
export const WALL_MIN = 8;
/** Fundas que caben en el abanico. */
export const FAN_MAX = 5;
/** Carátulas distintas que usa el muro como mucho. */
export const WALL_DISTINCT_MAX = 24;
/** Celdas del muro: 9 columnas × 5 filas en escritorio, 5 × 9 en el teléfono. */
export const WALL_CELLS = 45;

interface DiscographyItemLike {
  id: string;
  title: string;
  year: number | null;
  coverThumbUrl: string | null;
  coverResolved: boolean;
  community?: { average: number | null; count: number };
}

interface DiscographyLike {
  sections: { key: string; items: DiscographyItemLike[] }[];
}

/**
 * Secciones que respaldan el retrato cuando Principal no tiene ninguna carátula (openspec: add-artist-portrait-fallback),
 * por orden de preferencia. Apariciones no entra: ahí el artista es invitado en discos de otros.
 */
export const PORTRAIT_FALLBACK_SECTIONS = ["singles", "live", "compilations", "other"] as const;

/** Discos de las secciones de respaldo, en el orden de preferencia de sus secciones (la carátula aún sin resolver incluida). */
export function portraitFallbackItems(discography: DiscographyLike | null): DiscographyItemLike[] {
  if (!discography) return [];
  return PORTRAIT_FALLBACK_SECTIONS.flatMap((key) => discography.sections.find((section) => section.key === key)?.items ?? []);
}

/**
 * Carátulas de la discografía principal con imagen, en el orden de la discografía y sin repetir disco. `resolved` suma las
 * que se acaban de resolver al cargar la página (openspec: refine-artist-stage).
 */
export function stageCovers(discography: DiscographyLike | null, resolved: ReadonlyMap<string, string> = new Map()): StageCover[] {
  const main = discography?.sections.find((section) => section.key === "main")?.items ?? [];
  const seen = new Set<string>();
  const covers: StageCover[] = [];
  for (const item of main) {
    const thumbUrl = item.coverResolved ? item.coverThumbUrl : (resolved.get(item.id) ?? null);
    if (!thumbUrl || seen.has(item.id)) continue;
    seen.add(item.id);
    covers.push({ id: item.id, title: item.title, year: item.year, thumbUrl });
  }
  return covers;
}

/** Carátulas de la primera sección de respaldo que tenga alguna, y su disco mejor valorado (≥5 valoraciones, como en Principal). */
export interface PortraitFallback {
  covers: StageCover[];
  bestRatedId: string | null;
}

/**
 * Carátulas con las que se arma el retrato de un artista sin foto y sin carátulas en Principal (openspec:
 * add-artist-portrait-fallback): las de la primera sección de `PORTRAIT_FALLBACK_SECTIONS` que tenga alguna. `resolved` suma
 * las recién resueltas al cargar la página.
 */
export function portraitFallback(discography: DiscographyLike | null, resolved: ReadonlyMap<string, string> = new Map()): PortraitFallback {
  for (const key of PORTRAIT_FALLBACK_SECTIONS) {
    const items = discography?.sections.find((section) => section.key === key)?.items ?? [];
    const seen = new Set<string>();
    const covers: StageCover[] = [];
    let best: { id: string; average: number; count: number } | null = null;
    for (const item of items) {
      const thumbUrl = item.coverResolved ? item.coverThumbUrl : (resolved.get(item.id) ?? null);
      if (!thumbUrl || seen.has(item.id)) continue;
      seen.add(item.id);
      covers.push({ id: item.id, title: item.title, year: item.year, thumbUrl });
      const average = item.community?.average ?? null;
      const count = item.community?.count ?? 0;
      // Mayor media; empate, más valoraciones (la misma regla que `pickBestRated` de Principal).
      if (average !== null && (best === null || average > best.average || (average === best.average && count > best.count))) {
        best = { id: item.id, average, count };
      }
    }
    if (covers.length > 0) return { covers, bestRatedId: best?.id ?? null };
  }
  return { covers: [], bestRatedId: null };
}

export interface StageBackdrop {
  mode: StageMode;
  /** Muro: las carátulas distintas que se repiten; abanico: las fundas de la más reciente a la más antigua; sin carátulas: vacío. */
  covers: StageCover[];
  /** Abanico: la carátula del último trabajo, cuyo color desenfocado tiñe el fondo (aunque sea la del retrato). */
  ambient: StageCover | null;
}

/** Del disco más reciente al más antiguo; los que no tienen año, al final en su orden. */
export function newestFirst(covers: StageCover[]): StageCover[] {
  const dated = covers.filter((cover) => cover.year !== null).reverse();
  return [...dated, ...covers.filter((cover) => cover.year === null)];
}

/**
 * Fondo de la portada. `exclude` es la carátula que ya se usa como retrato: no se repite en el abanico (openspec:
 * refine-artist-stage); si no queda otra funda, el abanico dibuja el disco solo sobre su color.
 */
export function stageBackdrop(covers: StageCover[], exclude: string | null = null): StageBackdrop {
  if (covers.length >= WALL_MIN) return { mode: "wall", covers: covers.slice(0, WALL_DISTINCT_MAX), ambient: null };
  // En el abanico manda el último trabajo: va al frente y su color tiñe el fondo.
  if (covers.length >= 1) {
    const ordered = newestFirst(covers);
    return { mode: "fan", covers: ordered.filter((cover) => cover.id !== exclude).slice(0, FAN_MAX), ambient: ordered[0]! };
  }
  return { mode: "none", covers: [], ambient: null };
}

/** Celdas del muro: las carátulas repetidas en ciclo hasta llenar todas. */
export function wallCells(covers: StageCover[], cells = WALL_CELLS): StageCover[] {
  if (covers.length === 0) return [];
  return Array.from({ length: cells }, (_, index) => covers[index % covers.length]!);
}

/** Posición de cada funda del abanico: separación horizontal (%) y giro (grados). */
export function fanLayout(count: number): { left: number; rotate: number }[] {
  if (count <= 0) return [];
  if (count === 1) return [{ left: 0, rotate: -2 }];
  return Array.from({ length: count }, (_, index) => ({
    left: (index * (100 - 59)) / (count - 1),
    rotate: (index - (count - 1) / 2) * 3,
  }));
}

export type StagePortrait = { kind: "photo" } | { kind: "cover"; cover: StageCover } | { kind: "initials"; initials: string };

/** Iniciales del nombre: la primera letra de las dos primeras palabras (o la primera de una sola). */
export function initialsOf(name: string): string {
  const words = name
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+/u, ""))
    .filter(Boolean);
  const letters = words.slice(0, 2).map((word) => Array.from(word)[0]!.toLocaleUpperCase());
  return letters.join("") || "?";
}

/** La carátula del mejor valorado o, si no lo hay, la del más antiguo con año (o la primera); `null` sin carátulas. Las carátulas llegan en el orden de la discografía: año ascendente, sin año al final. */
function pickPortraitCover(covers: StageCover[], bestRatedId: string | null): StageCover | null {
  const best = bestRatedId ? covers.find((cover) => cover.id === bestRatedId) : undefined;
  if (best) return best;
  return covers.find((cover) => cover.year !== null) ?? covers[0] ?? null;
}

/**
 * Retrato: la foto; sin foto, la carátula del disco mejor valorado o, si no lo hay, la del disco principal más antiguo
 * con año; sin carátulas en Principal, la misma regla sobre la primera sección de respaldo con carátula (`fallback`,
 * add-artist-portrait-fallback); sin ninguna, las iniciales.
 */
export function stagePortrait(
  hasPhoto: boolean,
  covers: StageCover[],
  bestRatedId: string | null,
  name: string,
  fallback: PortraitFallback = { covers: [], bestRatedId: null },
): StagePortrait {
  if (hasPhoto) return { kind: "photo" };
  const cover = pickPortraitCover(covers, bestRatedId) ?? pickPortraitCover(fallback.covers, fallback.bestRatedId);
  if (cover) return { kind: "cover", cover };
  return { kind: "initials", initials: initialsOf(name) };
}
