import { Children, type ReactNode } from "react";
import { albumHref, artistHref, songHref } from "@/lib/catalog-links";

// La columna base es siempre `minmax(0, 1fr)`: sin `grid-cols-1` el track implícito es `auto` y toma el ancho
// mínimo del contenido, así que una tarjeta con título + insignia (Destacadas) desbordaba el viewport en mobile.
const COLS_CLASS = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  // Estantería de `/lists` (redesign-lists-page, D6): tarjetas verticales con el mosaico arriba, dos por fila en móvil y
  // hasta cuatro: con el riel al lado, cinco columnas dejaban mosaicos de ~150 px en escritorio.
  shelf: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
  // Estantería de `/me/lists`, sin riel y en una página más ancha (openspec: redesign-me-lists-phase2, D5).
  mine: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
} as const;

// Grilla de tarjetas de lista: una columna en mobile, más desde `sm`/`lg` según
// `cols`. Por defecto dos columnas (usado por las tres pestañas de /me/lists y
// por el perfil ajeno); las secciones de navegación de `/lists` piden 1 o 3
// para variar la densidad según qué tan detenida deba ser la lectura.
// Con dos tarjetas o menos, una grilla de 3 columnas deja la fila coja (un tercio vacío a la derecha): se cae a 2.
export function ListsGrid({ children, cols = 2 }: { children: ReactNode; cols?: 1 | 2 | 3 | "shelf" | "mine" }) {
  const effective = cols === 3 && Children.count(children) <= 2 ? 2 : cols;
  // En la estantería las columnas son fijas: con pocas tarjetas quedan del mismo tamaño que en una fila llena.
  return (
    <div className={`grid ${cols === "shelf" || cols === "mine" ? "gap-x-4 gap-y-6" : "gap-4"} ${COLS_CLASS[effective]}`}>{children}</div>
  );
}

const SEARCH_LINK = {
  artist: { type: "artist", key: "searchArtists" },
  "release-group": { type: "album", key: "searchAlbums" },
  recording: { type: "song", key: "searchSongs" },
} as const;

// Por dónde llenar una lista vacía: los elementos se agregan desde el catálogo, así que se lleva al buscador con el tipo
// elegido (openspec: redesign-me-lists-phase2, D2).
export function emptyListSearch(entityType: "artist" | "release-group" | "recording") {
  const { type, key } = SEARCH_LINK[entityType];
  return { href: `/search?type=${type}`, labelKey: key };
}

const ENTITY_KEY: Record<string, "entityTypeArtist" | "entityTypeAlbum" | "entityTypeSong"> = {
  artist: "entityTypeArtist",
  "release-group": "entityTypeAlbum",
  recording: "entityTypeSong",
};

export function entityTypeKey(entityType: string) {
  return ENTITY_KEY[entityType] ?? "entityTypeArtist";
}

// Ruta de catálogo del objetivo de un ítem de lista, según el tipo de la lista.
// `meta` lleva el nombre/título para el slug decorativo; sin él la ruta sigue
// siendo válida (solo el id), así que no es obligatorio.
interface ListItemHrefMeta {
  name?: string;
  title?: string;
  artistName?: string | null;
}

export function listItemHref(
  targetId: string,
  entityType: string,
  meta?: ListItemHrefMeta,
): string {
  if (entityType === "artist") return artistHref(meta?.name ?? meta?.title ?? "", targetId);
  if (entityType === "release-group") {
    return albumHref(meta?.artistName ?? null, meta?.title ?? "", targetId);
  }
  return songHref(meta?.artistName ?? null, meta?.title ?? "", targetId);
}

// Página dedicada de "Mostrar en listas" de un ítem puntual (openspec:
// show-item-in-lists) — a la que enlaza el "Ver más" del panel acotado a 4
// resultados. Mismo mapeo de tipo a ruta que `listItemHref`, con el
// sub-segmento fijo `/lists`.
export function itemListsHref(target: {
  type: string;
  id: string;
  name?: string;
  title?: string;
  artistName?: string | null;
}): string {
  return `${listItemHref(target.id, target.type, target)}/lists`;
}
