// Tipos mínimos — solo los campos que efectivamente consumimos.
// La respuesta real de MusicBrainz trae muchos más campos.

export interface MBArtistCreditItem {
  name: string;
  joinphrase?: string;
  artist: { id: string; name: string };
}

export interface MBArtistSummary {
  id: string; // mbid
  name: string;
  /** MusicBrainz lo manda en `null` en artistas sin tipo (p. ej. en relaciones de Mötley Crüe). */
  type?: string | null; // 'Person' | 'Group' | 'Orchestra' | 'Choir' | 'Character' | 'Other'
  disambiguation?: string;
}

export interface MBArtistRelation {
  /**
   * 'member of band', 'instrumental supporting musician', 'vocal supporting musician',
   * 'supporting musician', o tipos de URL ('wikidata', 'official homepage', ...).
   */
  type?: string;
  "target-type"?: string; // 'artist' | 'url' | ...
  direction?: string;
  attributes?: string[];
  begin?: string | null;
  end?: string | null;
  ended?: boolean;
  artist?: MBArtistSummary;
  /** Solo en relaciones de URL (`inc=url-rels`). */
  url?: { resource: string };
}

export interface MBArea {
  id: string;
  name: string;
}

export interface MBArtistDetail extends MBArtistSummary {
  /** ISO 3166-1 alfa-2 del área principal (no necesariamente la de nacimiento). */
  country?: string | null;
  area?: MBArea | null;
  "begin-area"?: MBArea | null;
  "end-area"?: MBArea | null;
  /** Fechas 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD': nacimiento y muerte en una persona. */
  "life-span"?: { begin?: string | null; end?: string | null; ended?: boolean | null };
  relations?: MBArtistRelation[];
}

export interface MBArtistSearchItem extends MBArtistSummary {
  score?: number; // relevancia asignada por MusicBrainz (0-100), ya ordenado por score
  country?: string; // ISO 3166-1 alfa-2 del área principal, si se conoce
  /** La búsqueda también trae fechas y lugar de inicio (openspec: refine-advanced-search-phase3). */
  "life-span"?: { begin?: string | null; end?: string | null; ended?: boolean | null };
  "begin-area"?: MBArea | null;
}

/** Campos de paginación comunes a las respuestas de búsqueda. */
export interface MBSearchPage {
  count?: number; // total de coincidencias
  offset?: number;
}

export interface MBArtistSearchResponse extends MBSearchPage {
  artists: MBArtistSearchItem[];
}

export interface MBReleaseGroup {
  id: string; // mbid
  title: string;
  "primary-type"?: string; // 'Album' | 'Single' | 'EP' | 'Broadcast' | 'Other'
  "secondary-types"?: string[]; // 'Compilation' | 'Live' | 'Remix' | 'Soundtrack' | ...
  "first-release-date"?: string; // 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' | ausente
  "artist-credit"?: MBArtistCreditItem[];
  /** Relaciones de URL (`inc=url-rels` del browse de discografía): de acá sale la de `wikidata`. */
  relations?: MBArtistRelation[];
}

export interface MBReleaseGroupBrowseResponse {
  /** Total de release-groups del artista (más allá de la página devuelta). */
  "release-group-count": number;
  "release-group-offset"?: number;
  "release-groups": MBReleaseGroup[];
}

export interface MBReleaseGroupSearchItem {
  id: string; // mbid
  title: string;
  "primary-type"?: string; // 'Album' | 'Single' | 'EP' | 'Broadcast' | 'Other'
  "secondary-types"?: string[]; // 'Compilation' | 'Live' | 'Remix' | 'Soundtrack' | ...
  "first-release-date"?: string; // 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' | ausente
  "artist-credit"?: MBArtistCreditItem[]; // requiere inc=artist-credits en la búsqueda
  score?: number;
  /** Cantidad de ediciones (releases) del grupo: señal barata de notoriedad (Abbey Road: 73; un sencillo suelto: 1). */
  count?: number;
}

export interface MBReleaseGroupSearchResponse extends MBSearchPage {
  "release-groups": MBReleaseGroupSearchItem[];
}

/**
 * Edición (release) con los campos que consume `pickRepresentativeRelease`. Llega en el
 * browse `/release?release-group=` (`MBReleaseBrowseByGroupItem`, que la extiende).
 *
 * Disponibilidad observada en el browse de ediciones:
 * - `status`, `date`, `country`, `disambiguation`, `title`, `packaging`: presentes.
 * - `media[].track-count`: presente con `inc=media`; si MusicBrainz lo omitiera para
 *   alguna edición, el criterio de recuento de pistas se degrada a "no aplica"
 *   (ver design.md D2) en vez de gastar un GET /release/{id} por candidato.
 */
export interface MBReleaseSummary {
  id: string; // mbid
  title?: string;
  status?: string; // 'Official' | 'Promotion' | 'Bootleg' | 'Pseudo-Release'
  date?: string; // 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' | ausente
  country?: string; // 'US' | 'GB' | 'XW' (Worldwide) | 'XE' (Europe) | ...
  packaging?: string | null; // 'Jewel Case' | 'Box' | 'Digipak' | ...
  disambiguation?: string;
  media?: { format?: string | null; "track-count"?: number }[];
}

/** Sello y número de catálogo de una edición (`inc=labels`). */
export interface MBLabelInfo {
  "catalog-number"?: string | null;
  label?: { id: string; name: string } | null;
}

/**
 * Edición tal como llega en el browse `/release?release-group=` con
 * `inc=labels+media+release-groups` (openspec: enrich-album-editions-and-credits):
 * todas las ediciones del grupo, de a 100, con sellos, formato por disco y el
 * release-group embebido (de ahí sale `first-release-date`).
 */
export interface MBReleaseBrowseByGroupItem extends MBReleaseSummary {
  media?: { position?: number; format?: string | null; "track-count"?: number }[];
  "label-info"?: MBLabelInfo[];
  "release-group"?: MBReleaseGroup;
  /** Relaciones de URL (`inc=url-rels`): de acá salen los enlaces de "Dónde verlo" (add-concert-videos-phase1). */
  relations?: MBUrlRelation[];
}

/** Relación de URL de una edición ('free streaming', 'amazon asin', 'purchase for mail-order'...). */
export interface MBUrlRelation {
  type?: string;
  "target-type"?: string;
  url?: { resource: string };
}

/**
 * Edición de la búsqueda `/release?query=arid:… AND format:…` (add-concert-videos-phase1): trae los formatos de sus
 * medios, su estado y el release-group con sus tipos, sin pedir nada más.
 */
export interface MBReleaseSearchItem extends MBReleaseSummary {
  "release-group"?: MBReleaseGroup;
}

export interface MBReleaseSearchResponse {
  count: number;
  offset?: number;
  releases: MBReleaseSearchItem[];
}

export interface MBReleaseBrowseByGroupResponse {
  "release-count": number;
  "release-offset"?: number;
  releases: MBReleaseBrowseByGroupItem[];
}

/**
 * Relación de artista de una edición o de una grabación
 * (`inc=artist-rels+recording-level-rels`): los créditos de personal.
 */
export interface MBCreditRelation {
  type: string; // 'instrument' | 'vocal' | 'producer' | 'engineer' | 'mix' | 'design/illustration' | ...
  "target-type": string; // solo interesan las de 'artist' (y 'work' para la autoría)
  direction?: string;
  attributes?: string[]; // instrumentos y matices: 'guitar', 'lead vocals', 'assistant'
  "target-credit"?: string; // nombre acreditado cuando difiere del nombre del artista
  artist?: MBArtistSummary;
  /**
   * Obra vinculada (`type: 'performance'`, `target-type: 'work'`), con sus relaciones de
   * artista (`writer`, `composer`, `lyricist`…) gracias a `work-rels+work-level-rels`.
   */
  work?: MBWork;
}

/** Obra de MusicBrainz embebida en la relación `performance` de una grabación. */
export interface MBWork {
  id: string; // mbid
  title: string;
  relations?: MBCreditRelation[];
}

export interface MBRecordingSearchItem {
  id: string; // mbid
  title: string;
  disambiguation?: string; // ej. 'live, 1972-06-27: Long Beach Arena'
  length?: number; // milisegundos
  "first-release-date"?: string; // 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' | ausente
  "artist-credit"?: MBArtistCreditItem[]; // requiere inc=artist-credits en la búsqueda
  /**
   * Ediciones donde aparece, con su release-group embebido: la búsqueda las trae TODAS (más que
   * la página de 100 del browse). Son las apariciones de la búsqueda de Canciones y el filtro de
   * álbum exacto (openspec: redesign-advanced-search, speed-up-search).
   */
  releases?: MBReleaseWithReleaseGroup[];
  score?: number;
}

export interface MBRecordingSearchResponse extends MBSearchPage {
  recordings: MBRecordingSearchItem[];
}

/** Edición con su release-group embebido, como la trae la búsqueda de recordings. */
export interface MBReleaseWithReleaseGroup {
  id: string; // mbid
  title: string;
  status?: string;
  date?: string; // 'YYYY' | 'YYYY-MM' | 'YYYY-MM-DD' | ausente
  "release-group"?: {
    id: string; // mbid
    title: string;
    "primary-type"?: string;
    "secondary-types"?: string[];
  };
}

export interface MBTrack {
  position: number;
  recording: { id: string; title: string; length?: number; relations?: MBCreditRelation[] };
  "artist-credit"?: MBArtistCreditItem[];
}

export interface MBMedium {
  position: number; // usado como disc_number
  /** Puede faltar: MusicBrainz devuelve medios sin lista de pistas (p. ej. "Outlawed"). */
  tracks?: MBTrack[];
}

export interface MBRelease {
  id: string; // mbid
  title: string;
  date?: string;
  media?: MBMedium[];
  /** Relaciones de nivel edición (con `inc=artist-rels`). */
  relations?: MBCreditRelation[];
}

// ---------------------------------------------------------------------------
// Eventos (openspec: add-shared-concerts-phase1/phase3): browse `/event?artist=…&inc=place-rels+area-rels+artist-rels+series-rels+event-rels`.
// ---------------------------------------------------------------------------

export interface MBEventArea {
  id: string;
  name: string;
  type?: string | null; // 'Country' | 'City' | 'Subdivision' | ...
  "iso-3166-1-codes"?: string[];
}

export interface MBEventPlace {
  id: string;
  name: string;
  area?: MBEventArea | null;
}

export interface MBEventRelation {
  type?: string; // 'held at' | 'main performer' | 'support act' | 'guest performer' | 'part of' | 'parts' | ...
  "target-type"?: string; // 'place' | 'area' | 'artist' | 'series' | 'event' | ...
  direction?: "forward" | "backward";
  place?: MBEventPlace;
  area?: MBEventArea;
  artist?: { id: string; name: string };
  /** Serie (`inc=series-rels`, add-shared-concerts-phase3): una gira es `type: 'Tour'`. */
  series?: { id: string; name: string; type?: string | null };
  /** Otro evento (`inc=event-rels`): con `type: 'parts'` y `direction: 'backward'`, el festival del que es parte. */
  event?: { id: string; name: string; type?: string | null; cancelled?: boolean; "life-span"?: { begin?: string | null; end?: string | null } };
}

export interface MBEvent {
  id: string;
  name: string;
  type?: string | null; // 'Concert' | 'Festival' | 'Award ceremony' | ...
  cancelled?: boolean;
  "life-span"?: { begin?: string | null; end?: string | null };
  relations?: MBEventRelation[];
}

export interface MBEventBrowseResponse {
  "event-count": number;
  "event-offset"?: number;
  events: MBEvent[];
}
