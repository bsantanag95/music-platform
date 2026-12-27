import type { VideoStoryboard } from "@/lib/share/video/storyboard";
import type { ShareFormat, ShareLocale, ShareTargetKind } from "@/lib/share/kinds";

// Objetivo de compartir (design D3 de add-share-foundation): todo lo que la imagen y los metadatos necesitan,
// calculado SIEMPRE como visitante anónimo y con los textos ya localizados. La versión de la imagen es un hash
// de este objeto, así que metadatos e imagen no pueden divergir.

/** Imagen remota del catálogo o del storage. `url` nula = sin imagen (sin carátula, retirada o sin foto). */
export interface ShareImageRef {
  url: string | null;
  /** Texto del recuadro tipográfico cuando no hay imagen o falla al obtenerse. */
  fallbackTitle: string;
  fallbackSubtitle: string | null;
}

export type ShareMedia =
  | { type: "cover"; cover: ShareImageRef }
  | { type: "mosaic"; covers: ShareImageRef[] }
  | { type: "photo"; photo: ShareImageRef; monogram: string }
  | {
      type: "identity";
      avatarUrl: string | null;
      monogram: string;
      /** Variante determinista del monograma (`monogramStyle`): 0 dorado, 1 petróleo. */
      monogramVariant: 0 | 1;
      covers: ShareImageRef[];
    }
  | { type: "typographic" };

/** Media de la comunidad ya filtrada por el umbral: `null` por debajo de 5 valoraciones. */
export interface ShareCommunityScore {
  averageStars: number;
  count: number;
}

/** Ranking de una Lámina: los formatos que no son Enlace dibujan esto en lugar del medio. */
export interface ShareTopCard {
  format: "top5" | "top10" | "grid9";
  byline: string;
  items: Array<{ cover: ShareImageRef; title: string; subtitle: string | null; stars: number | null; detailedScore: number | null }>;
}

/** Lámina de discografía: todos sus formatos dibujan esto. Sin números de avance: solo la proporción de la barra. */
export interface ShareDiscographyCard {
  byline: string;
  rated: string;
  discs: Array<{ cover: ShareImageRef; title: string; year: number | null; stars: number; detailedScore: number | null }>;
  more: number;
  progressPercent: number | null;
  /** Vista Por canción, cuando es la del dueño y está disponible: columnas = discos, filas = pistas. */
  songs?: ShareSongGrid;
}

export interface ShareScore {
  stars: number;
  detailedScore: number | null;
}

export interface ShareSongGrid {
  columns: Array<{ cover: ShareImageRef; title: string; year: number | null; score: ShareScore | null }>;
  /** Una fila por número de pista; `null` es una pista sin valorar o que el disco no tiene. */
  rows: Array<Array<ShareScore | null>>;
  moreDiscs: number;
  moreTracks: number;
}

/** Lámina de un álbum: sus pistas como barras con la nota. */
export interface ShareDiscographyAlbumCard {
  byline: string;
  cover: ShareImageRef;
  year: number | null;
  tracks: Array<{ number: number; title: string; score: ShareScore | null }>;
  more: number;
}

/**
 * Tier list: siete niveles de S a F, vacíos incluidos, sin la bandeja. Solo los primeros 10 discos llevan carátula (ADR 0051); el resto
 * va con `cover.url` nula, como ficha de texto. Las notas, solo si la tier list las muestra; los títulos sobre las carátulas, solo si los
 * encendió (`showTitles`, add-tier-list-titles). Entra en la versión de la imagen, así que cambiarla no sirve la vieja.
 */
export interface ShareTierCard {
  byline: string;
  labels: string[];
  showTitles: boolean;
  tiers: Array<Array<{ cover: ShareImageRef; title: string; stars: number | null; detailedScore: number | null }>>;
}

/**
 * Año en discos (add-year-in-discs-phase2): Top 5, doce meses con su disco más escuchado y cifras. Hasta 10 carátulas distintas (ADR 0051); el resto va con
 * `url` nula y se dibuja con su título.
 */
export interface ShareYearCard {
  byline: string;
  topLabel: string;
  top: Array<{ cover: ShareImageRef; title: string }>;
  months: Array<{ label: string; disc: { cover: ShareImageRef; title: string } | null }>;
  stats: string[];
}

/**
 * Duelo (add-tournaments-phase1): los dos lados con su imagen y «¿Quién gana?». Nunca porcentajes ni votos (ADR 0082). La foto de un
 * artista sale de Commons con crédito; un disco o una canción, con la carátula de 250 px sin ampliar.
 */
export interface ShareDuelCard {
  question: string;
  sides: [ShareDuelSide, ShareDuelSide];
  /** «Mi voto» (add-tournaments-phase3): el lado elegido, destacado, y su etiqueta. Nunca quién vota. */
  chosen?: "a" | "b";
  chosenLabel?: string;
}

export interface ShareDuelSide {
  title: string;
  subtitle: string | null;
  image: ShareImageRef;
  imageKind: "photo" | "cover";
  initials: string;
  color: string;
}

/**
 * Cuadro (add-tournaments-phase1, tramo B): solo texto, sin ninguna carátula ni foto (ADR 0082, T11). El campeón (o «en juego») y las rondas
 * resumidas desde la final hacia atrás, con quién llegó a cada una; `null` donde el cruce anterior aún no tiene ganador.
 */
export interface ShareBracketCard {
  byline: string;
  champion: string | null;
  championLabel: string;
  inPlayLabel: string;
  stages: Array<{ label: string; names: Array<string | null> }>;
}

/**
 * «El que gana sigue» (add-winner-stays-format, D11): quién quedó en pie, con una sola foto o carátula (la del torneo va sin ninguna), y hasta
 * dos frases sobre su racha y la mejor. `name` nulo: la partida sigue en juego.
 */
export interface ShareWinnerStaysCard {
  byline: string;
  label: string;
  name: string | null;
  side: { image: ShareImageRef; imageKind: "photo" | "cover"; initials: string; color: string } | null;
  lines: string[];
}

/**
 * «Canción por canción» (add-versus-albums): los dos discos con el color de su campo, el marcador (nulo mientras la comunidad no tenga
 * resultado) y hasta tres canciones con las que ganó `winner`. Solo texto: sin carátulas.
 */
export interface ShareVersusCard {
  byline: string;
  label: string;
  a: ShareVersusSide;
  b: ShareVersusSide;
  winner: "a" | "b" | null;
  songs: string[];
}
interface ShareVersusSide {
  name: string;
  artist: string | null;
  score: number | null;
  color: string;
  ink: string;
}

/** Tabla de una liga (add-tournaments-phase5): solo texto. */
export interface ShareLeagueCard {
  byline: string;
  status: string;
  division: string;
  pointsLabel: string;
  rows: Array<{ rank: number; name: string; points: number; relegated: boolean }>;
}

export interface ShareCard {
  kicker: string;
  title: string;
  subtitle: string | null;
  meta: string[];
  media: ShareMedia;
  community: ShareCommunityScore | null;
  credits: string[];
  /** Cita de lo que escribió una persona (reseña, comentario), ya recortada. */
  quote?: string | null;
  /** Estrellas de quien escribió; nunca un número derivado de ellas. */
  stars?: number | null;
  /** Puntaje detallado, solo en lo que su dueño hizo público: la reseña no lo lleva. */
  detailedScore?: number | null;
  /** Firma de quien escribió (`@usuario`), que no es quien comparte. */
  byline?: string | null;
  top?: ShareTopCard;
  discography?: ShareDiscographyCard;
  discographyAlbum?: ShareDiscographyAlbumCard;
  tier?: ShareTierCard;
  year?: ShareYearCard;
  duel?: ShareDuelCard;
  bracket?: ShareBracketCard;
  winnerStays?: ShareWinnerStaysCard;
  versus?: ShareVersusCard;
  league?: ShareLeagueCard;
}

export interface ShareTarget {
  kind: ShareTargetKind;
  /** Referencia estable del objeto (id, slug o `<slug>:<año>`; `-` en los índices). */
  ref: string;
  locale: ShareLocale;
  /** Ruta canónica con locale y sin query (`/es/album/<slug-id>`). */
  canonicalPath: string;
  title: string;
  description: string;
  imageAlt: string;
  /** Nombre del PNG descargado, sin extensión. */
  downloadName: string;
  /** Formatos que ofrece, con el primero por defecto. Sin esto, Enlace e Historia. */
  formats?: ShareFormat[];
  card: ShareCard;
  /** Guion del video corto (add-tournaments-phase6): solo en cuadros y torneos en vivo con campeón. */
  video?: VideoStoryboard;
}
