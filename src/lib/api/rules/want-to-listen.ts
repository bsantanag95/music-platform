// Valores y reglas del contrato de la API sin zod, para que un componente los use sin cargar los esquemas
// (docs/06-operations/frontend-performance.md, "zod fuera de la carga inicial"). Los esquemas de `../schemas/` los reexportan.

/** Orden del listado propio (openspec: redesign-want-to-listen-toolbar): `recent` es el de siempre. */
export const WANT_TO_LISTEN_SORTS = ["recent", "oldest", "alpha"] as const;
