// Umbrales del descubrimiento de álbumes (openspec: add-album-discovery).
// Ajustables sin migración: son constantes de servicio, no columnas.

/**
 * Elegibilidad del álbum en el riel "Mejor valorados": un álbum solo entra
 * si tiene al menos esta cantidad de valoraciones. Evita que un promedio alto
 * con muy pocas señales quede por encima de uno respaldado por muchas.
 */
export const MIN_RATINGS_PER_ALBUM = 3;


/**
 * Visibilidad del riel: una sección por reglas se muestra solo si hay al
 * menos esta cantidad de álbumes elegibles. Debajo de eso el riel se omite
 * por completo (no se muestra vacío).
 */
export const MIN_ALBUMS_FOR_SECTION = 6;

/** Cuántos ítems muestra cada riel de la portada de /explore (sin paginar). */
export const RAIL_SIZE = 12;

/**
 * Navegación rápida de `/explore`: la fila de enlaces a las secciones solo aparece si la página renderiza al menos
 * esta cantidad. Con menos, la página cabe casi entera y la fila sería ruido.
 */
export const MIN_SECTIONS_FOR_JUMP_NAV = 4;

/** Tamaño de página de los listados filtrados por década, familia o género. */
export const FILTERED_PAGE_SIZE = 24;

/** Categorías de release-group que cuentan como "novedad". */
export const NEW_RELEASE_CATEGORIES = ["studio", "single_ep"] as const;

/**
 * Ventana del riel "Novedades" de `/explore`: solo cuenta lo lanzado en los últimos N días (hasta
 * hoy, inclusive). Ajustable sin migración; si el riel queda oculto a menudo, subirla (p. ej. 180).
 */
export const NEW_RELEASE_WINDOW_DAYS = 90;

/**
 * Ventana del riel y del listado de "Próximos lanzamientos" de `/explore`: desde mañana hasta hoy +
 * N días. Más amplia que la de Inicio (60–90) porque Explorar es la vista completa, no el resumen.
 */
export const UPCOMING_WINDOW_DAYS = 180;

/**
 * Cuenta curadora: sus listas públicas de álbumes son el contenido editorial
 * de `/explore`. Sin `password_hash` — no puede iniciar sesión. La siembra
 * `scripts/seed-discovery.ts` la crea; el frontend arma con este `username`
 * el enlace al detalle de sus listas.
 */
export const CURATOR_USERNAME = "exploracion";
export const CURATOR_DISPLAY_NAME = "Exploración";

/**
 * Colecciones generadas (openspec: automate-explore-collections, ADR 0033): una plantilla se
 * regenera cuando su última corrida exitosa tiene más de estos días. Constante de servicio.
 */
export const COLLECTION_REFRESH_DAYS = 7;

/** Una corrida `running` más vieja que esto se da por muerta (proceso cortado). */
export const COLLECTION_RUNNING_STALE_MS = 15 * 60 * 1000;

/** Máximo de tarjetas del riel "Colecciones destacadas" de `/explore`. */
export const FEATURED_RAIL_LIMIT = 6;

/** Ítems por colección generada. */
export const COLLECTION_SIZE = 12;

/**
 * Colecciones del día 0 (openspec: add-day-zero-collections, ADR 0035): candidatos que pide una plantilla
 * para poder descartar los que no tengan carátula (3 × `COLLECTION_SIZE`).
 */
export const CANDIDATE_POOL = 36;

/** Resoluciones de carátula (Cover Art Archive) permitidas por corrida de una plantilla. */
export const COVER_RESOLVE_BUDGET = 40;

/** Resoluciones de carátula en paralelo (CAA, sin la cola de MusicBrainz). */
export const COVER_RESOLVE_CONCURRENCY = 4;

/** Ancho, en años, de una "era" de "Para entrar a {género}": un álbum por era. */
export const ERA_YEARS = 5;

/**
 * Colecciones que muestra la portada de `/explore` (openspec: unify-explore-collections, ADR 0038): una sola sección, que mezcla las
 * curadas a mano y las generadas por plantilla. Es también el tamaño del mosaico (`MOSAIC_LIMIT`) y el tope con el que la consola dice
 * qué se ve: con un número distinto, marcaba como visibles colecciones que nadie veía.
 */
export const COLLECTION_RAIL_LIMIT = 6;

/** Techo de lectura de las colecciones vigentes en `/explore/collections`: seguridad, no criterio editorial. */
export const HUB_COLLECTION_LIMIT = 120;

/** Cuántas colecciones del hub calculan su frase de contexto (un presentador por colección); el resto no lleva línea. */
export const HUB_SUMMARY_LIMIT = 24;

/** Colecciones por página del archivo de `/explore/collections`. */
export const ARCHIVE_PAGE_SIZE = 24;

/**
 * "Popular ahora" (openspec: explore-popular-now): desde cuántas personas se muestra la cifra "N personas" (el mismo umbral que
 * las cifras de los géneros). Por debajo, el ítem aparece sin cifra: con pocas personas, presumirla sería exagerar.
 */
export const POPULARITY_FIGURE_MIN = 5;

/** Ventana con la que se calculó lo popular ahora: 30 días, 90 días o desde siempre. */
export type PopularWindow = "month" | "quarter" | "all";

/** Década válida (año de inicio: 1890, 1990, …): múltiplo de 10 entre 1800 y 2100. */
export function isValidDecade(decade: number): boolean {
  return Number.isInteger(decade) && decade % 10 === 0 && decade >= 1800 && decade <= 2100;
}

/**
 * Primera década que tiene tarjeta propia en la grilla de "Explorar por década" (openspec: redesign-explore-decades). Las
 * anteriores van detrás de "Décadas anteriores". Es una decisión de producto, no un umbral de datos: una regla por cifras
 * movería una década de sitio cuando se ingieren discos.
 */
export const MOSAIC_FIRST_DECADE = 1950;

/** Cuántos géneros de un artista cuentan para su escena: los mismos tres que heredan sus álbumes (migración 0060). */
export const SCENE_GENRES_PER_ARTIST = 3;

/** Cruce de género y década de la portada (openspec: redesign-explore-cross-phase1): discos que muestra. */
export const CROSS_SIZE = 5;

/** Con menos discos, la década de un cruce sale apagada. "Todas" se ofrece siempre. */
export const MIN_ALBUMS_PER_CROSS = 3;

/** Discos de un mismo artista en un cruce: con uno solo, muchos cruces de un catálogo chico quedarían incompletos. */
export const CROSS_ALBUMS_PER_ARTIST = 2;

/** Un disco entra en el cruce de una familia si la tiene entre estos primeros géneros; uno secundario sorprendería. */
export const CROSS_GENRES_PER_ALBUM = 3;
