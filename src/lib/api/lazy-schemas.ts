import type { z } from "zod";

// Esquemas de respuesta cargados al llamar a la API, no al cargar la página (docs/06-operations/frontend-performance.md,
// "zod fuera de la carga inicial"). Los módulos de `src/lib/api/` y los componentes de cliente no importan sus esquemas de
// forma estática: zod y los `z.object(...)` costaban ~260 ms de CPU por carga en un móvil (CPU ×4) aunque la persona no
// tocara nada. En su lugar:
//
//   const schemas = lazySchemas(() => import("./schemas/diary"));
//   apiFetch(`/api/me/diary/${id}`, schemas.ListenEntryResponseSchema, init);
//
// `apiFetch` pide el módulo en paralelo con la petición. Los tipos se siguen importando con `import type`. El análisis de
// contratos (`src/lib/api/contracts/analysis.ts`) resuelve `schemas.X` al módulo del `import()`.

const LAZY = Symbol("lazySchema");

export interface LazySchema<T> {
  readonly [LAZY]: true;
  /** Nombre exportado en el módulo de esquemas (para mensajes de error). */
  readonly schemaName: string;
  load(): Promise<z.ZodType<T>>;
}

/** Solo los exports que son esquemas zod, cada uno como `LazySchema` de su tipo de salida. */
export type LazySchemaModule<M> = {
  readonly [K in keyof M as M[K] extends z.ZodType ? K : never]: M[K] extends z.ZodType ? LazySchema<z.output<M[K]>> : never;
};

export function isLazySchema<T = unknown>(value: unknown): value is LazySchema<T> {
  return typeof value === "object" && value !== null && LAZY in value;
}

export function lazySchemas<M extends object>(loader: () => Promise<M>): LazySchemaModule<M> {
  let pending: Promise<M> | undefined;
  // Un fallo al pedir el chunk (red caída) no queda guardado: la próxima llamada lo vuelve a intentar.
  const load = () =>
    (pending ??= loader().catch((error: unknown) => {
      pending = undefined;
      throw error;
    }));
  const cache = new Map<string, LazySchema<unknown>>();
  return new Proxy({} as LazySchemaModule<M>, {
    get(_target, key) {
      if (typeof key !== "string") return undefined;
      let entry = cache.get(key);
      if (!entry) {
        entry = {
          [LAZY]: true,
          schemaName: key,
          async load() {
            const schema = (await load())[key as keyof M];
            if (!schema) throw new Error(`El módulo de esquemas no exporta ${key}`);
            return schema as unknown as z.ZodType<unknown>;
          },
        };
        cache.set(key, entry);
      }
      return entry;
    },
  });
}
