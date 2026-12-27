// Umbrales y topes de la página de género (openspec: redesign-genre-page). Ajustables sin migración:
// son constantes de servicio. Los umbrales de elegibilidad se reutilizan de Explorar y del bloque de
// comunidad del álbum para que una misma regla no exista dos veces.

import { MIN_ALBUMS_FOR_SECTION, MIN_RATINGS_PER_ALBUM, RAIL_SIZE } from "@/services/discovery/constants";
import { COMMUNITY_MIN_COUNT } from "@/services/catalog/album-community-shared";

export { MIN_ALBUMS_FOR_SECTION, MIN_RATINGS_PER_ALBUM, COMMUNITY_MIN_COUNT };

/** Una lista cuenta como "del género" si tiene al menos tantos álbumes del subárbol. */
export const GENRE_LIST_MIN_ALBUMS = 3;

/** "Por década" solo con álbumes de estudio en al menos tantas décadas. */
export const GENRE_DECADES_MIN = 2;

/** Tope de cada riel del Resumen (igual que los rieles de Explorar). */
export const GENRE_RAIL_SIZE = RAIL_SIZE;

/** Discos en «Por dónde empezar» (openspec: modernize-genre-page). */
export const GENRE_START_SIZE = 6;

/** El nivel de premiados se usa con al menos tantos artistas. El de valorados exige la sección llena. */
export const GENRE_START_MIN_HONORED = 4;

/** Artistas en el Resumen. */
export const GENRE_OVERVIEW_ARTISTS = 8;

/** Listas en el carrusel del Resumen. */
export const GENRE_OVERVIEW_LISTS = 6;

/** Reseñas recientes en el Resumen. */
export const GENRE_REVIEWS_SIZE = 5;

/** Tamaño de página de las pestañas Álbumes, Artistas y Listas. */
export const GENRE_PAGE_SIZE = 24;

/** Subgéneros directos con foto al principio del Resumen (openspec: modernize-genre-page). */
export const GENRE_SUBGENRE_CARDS = 4;

/** Subgéneros directos en la lista, después de las tarjetas. */
export const GENRE_SUBGENRE_ROWS = 24;

/** Subgéneros propios que enlaza cada uno; el resto, en la pestaña Subgéneros. */
export const GENRE_SUBGENRE_CHILDREN = 4;

/** Géneros en «Influyó en». */
export const GENRE_INFLUENCED_LIMIT = 9;

/** Artistas que nombra cada subgénero y retratos de la cabecera. */
export const GENRE_FACES = 3;

/** Largo máximo de la oración de Wikipedia de la cabecera: más larga no se muestra (no se recorta). */
export const GENRE_LEAD_MAX_CHARS = 280;

/** Vigencia del texto de Wikipedia: pasado este tiempo se vuelve a sincronizar. */
export const GENRE_ABOUT_REFRESH_MS = 30 * 24 * 60 * 60 * 1000;

/** Largo aproximado del primer párrafo de "Sobre el género". */
export const GENRE_ABOUT_EXCERPT_CHARS = 600;

// --- Descubrimiento de artistas (openspec: add-genre-artist-discovery) ---
// Se ajustan sin migración. El umbral de discografía corta NO se relaja para compensar la falta de
// datos: lo que falta (discografías sin explorar) se completa, no se reinterpreta.

/** Discografía corta: hasta tantos discos propios (estudio y single/EP como artista principal). */
export const DISCOVER_MAX_ALBUMS = 5;

/** Señal de comunidad del orden «descubrir»: media mínima de un álbum del género con valoraciones suficientes. */
export const DISCOVER_MIN_AVG = 3.5;

/** El riel «Para descubrir» se muestra solo con al menos tantos artistas elegibles. */
export const DISCOVER_MIN_ARTISTS = 4;

/** Artistas cuya discografía se completa en segundo plano por visita (acota la cola de MusicBrainz). */
export const GENRE_DISCOGRAPHY_PREFETCH = 3;
