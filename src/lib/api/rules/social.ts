// Valores y reglas del contrato de la API sin zod, para que un componente los use sin cargar los esquemas
// (docs/06-operations/frontend-performance.md, "zod fuera de la carga inicial"). Los esquemas de `../schemas/` los reexportan.

/** Orden del índice de reseñas de un objetivo (openspec: redesign-album-page). */
export const REVIEW_SORTS = ["recent", "best", "worst"] as const;
export type ReviewSort = (typeof REVIEW_SORTS)[number];
