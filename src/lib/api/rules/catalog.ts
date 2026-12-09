// Valores y reglas del contrato de la API sin zod, para que un componente los use sin cargar los esquemas
// (docs/06-operations/frontend-performance.md, "zod fuera de la carga inicial"). Los esquemas de `../schemas/` los reexportan.

/** Categorías de un release-group, en el orden en que se muestran (estudio primero). */
export const RELEASE_GROUP_CATEGORIES = ["studio", "single_ep", "compilation", "live_other"] as const;
export type ReleaseGroupCategory = (typeof RELEASE_GROUP_CATEGORIES)[number];

/** La categoría si `value` es una de las válidas (un parámetro de la URL, por ejemplo); si no, `undefined`. */
export function parseReleaseGroupCategory(value: unknown): ReleaseGroupCategory | undefined {
  return RELEASE_GROUP_CATEGORIES.find((category) => category === value);
}
