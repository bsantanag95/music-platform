import type { MyRatingEntry } from "@/lib/api/schemas/my-ratings";

// Acciones sobre las valoraciones de una sección, resueltas por `MyRatingsList`.
// Compartidas por los dos modos de visualización (Muro y Lista).
export interface RatingsRowActions {
  /** Actualiza la entrada en el lugar (cambio de estrellas inline). */
  onUpdate: (id: string, entry: MyRatingEntry) => void;
  /** Abre el diálogo de puntaje, elevado al orquestador, con la valoración de la entrada. */
  onEdit: (entry: MyRatingEntry) => void;
}

// Qué datos repetidos conviene ocultar según la agrupación: bajo "Por artista" el encabezado ya dice
// el artista y el subencabezado el tipo; bajo "Por tipo" el encabezado ya dice el tipo. Solo
// "Sin agrupar" muestra ambos en cada entrada.
export interface RatingsDisplay {
  showArtist: boolean;
  showType: boolean;
}

export interface RatingsRendererProps {
  entries: MyRatingEntry[];
  actions: RatingsRowActions;
  display: RatingsDisplay;
  /** Ids de las valoraciones cuya carátula se carga con prioridad (las de arriba, sin scroll). */
  priorityIds?: ReadonlySet<string>;
  /** El orden vigente es un ranking («Mejor nota»): la Lista numera las filas. El Muro lo ignora. */
  showRank?: boolean;
}
