// Familias de colección (openspec: unify-explore-collections, ADR 0038). Módulo puro y sin base de datos:
// lo usan la generación, la consola, las lecturas de Explorar y sus pruebas.
//
// Desde la migración 0071 la familia **vive en la fila** de `user_list_featured`, no se deriva. Este registro
// declara la familia que cada plantilla escribe al generar su colección; una colección curada recibe la que
// elige quien la destaca. Por eso ya no hay `familyOf` ni familia de respaldo: una fila retirada del registro
// conserva la familia con la que se escribió.

export const COLLECTION_FAMILIES = ["ephemeris", "awards", "releases", "discovery", "rankings"] as const;

export type CollectionFamily = (typeof COLLECTION_FAMILIES)[number];

/** Familia que declara cada plantilla del registro (`template_key`) y que la generación escribe en la fila. */
export const TEMPLATE_FAMILY: Record<string, CollectionFamily> = {
  anniversaries: "ephemeris",
  "grammy-winners": "awards",
  "new-releases": "releases",
  upcoming: "releases",
  "genre-spotlight": "discovery",
  "one-per-decade": "discovery",
  // Rankings calculados de la actividad de la gente. La familia se llamaba `community` y se renombró para no
  // confundirla con las listas que escribe la comunidad (`/lists`).
  "top-rated-quarter": "rankings",
  "popular-month": "rankings",
};

/**
 * Si la regla de cada plantilla ya tiene su propia sección en la portada de `/explore` (openspec: redesign-explore-cross-phase2, D3): ahí
 * su colección repetiría la sección, así que la portada la deja fuera. Sigue en la página de colecciones, en el archivo y en Inicio. Toda
 * plantilla lo declara (un test lo exige). El criterio es la plantilla, no la familia: una colección curada nunca se excluye.
 */
export const TEMPLATE_HAS_OWN_SECTION: Record<string, boolean> = {
  "new-releases": true, // Lanzamientos
  upcoming: true, // Lanzamientos
  "grammy-winners": true, // Premios
  "top-rated-quarter": true, // Lo que mueve a la comunidad
  "popular-month": true, // Lo que mueve a la comunidad
  anniversaries: false,
  "genre-spotlight": false,
  "one-per-decade": false,
};

/** Claves de las plantillas que la portada de `/explore` no muestra como colección. */
export const OWN_SECTION_TEMPLATE_KEYS: readonly string[] = Object.keys(TEMPLATE_HAS_OWN_SECTION).filter(
  (key) => TEMPLATE_HAS_OWN_SECTION[key],
);

export function isCollectionFamily(value: string | undefined | null): value is CollectionFamily {
  return (COLLECTION_FAMILIES as readonly string[]).includes(value ?? "");
}
