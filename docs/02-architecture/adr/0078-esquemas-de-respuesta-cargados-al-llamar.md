# ADR 0078 — Esquemas de respuesta cargados al llamar a la API

## Estado

Aceptado (2026-12-09, `feature/mobile-hydration`). Reemplaza la decisión "Zod se queda en el cliente, pero no en el layout" de
`docs/06-operations/frontend-performance.md`: zod tampoco carga con las páginas. Medición en ese mismo documento.

## Contexto

- En un móvil (CPU ×4) la carga de cada página tenía entre 0,7 y 1,3 s de TBT. El perfil de CPU de Inicio y de Álbum mostraba
  unos 260 ms solo en evaluar el chunk de zod (100 KB sin comprimir, 28 KB gzip) y los `z.object(...)` de los esquemas.
- Ninguna de las páginas principales llama a la API al cargarse sin sesión: zod se descargaba y se evaluaba para validar
  respuestas que, en esa visita, quizá nunca llegaban.
- Llegaba por dos caminos: los módulos de `src/lib/api/*.ts` (los importa cualquier botón con una acción) importaban sus
  esquemas de forma estática, y varios componentes pasaban a `apiFetch` un esquema importado o usaban constantes y enumeraciones
  definidas en un módulo de esquemas (`COLLECTION_NOTE_MAX`, `ReleaseGroupCategorySchema.options`).

## Decisión

1. **`apiFetch` acepta un esquema diferido.** `lazySchemas(() => import("./schemas/<dominio>"))` (`src/lib/api/lazy-schemas.ts`)
   devuelve un objeto cuyas propiedades son esquemas que se cargan al usarse. `apiFetch` pide el módulo en paralelo con la
   petición, así que la primera llamada no espera dos idas. Un fallo al cargar el chunk no queda guardado: la siguiente
   llamada lo reintenta. Si la respuesta es un error, no se espera al esquema.
2. **El código de cliente no importa esquemas de forma estática**, salvo los formularios de `auth/`, que validan con ellos
   antes de enviar. Los tipos se importan con `import type`. Un 204 usa `NoContentResponseSchema` de `schemas/common`, no
   `z.null()` en línea.
3. **Los valores que necesita la interfaz viven sin zod en `src/lib/api/rules/`** (topes, patrones, listas de valores,
   `isValidConcertDate`, `parseReleaseGroupCategory`), y los módulos de esquemas los reexportan. El servidor los sigue validando
   con los esquemas.
4. **El análisis de contratos (ADR 0073) resuelve `schemas.X`** al módulo del `import()` de `lazySchemas`, así que el
   manifiesto y las pruebas de contrato no cambian.
5. **Lo comprueba `src/app/[locale]/layout-client-imports.test.ts`**: recorre los imports estáticos de cada página (con sus
   layouts) y falla si un módulo de cliente llega a zod o a un esquema, salvo en `auth/`.

## Consecuencias

- Inicio, Artista, Álbum, Canción, Búsqueda, Listas, Actividad, el perfil y el resto de páginas fuera de `auth/` dejan de
  descargar y evaluar zod al cargarse (29–41 KB gzip menos de JavaScript en las medidas).
- La primera acción que llama a la API descarga el chunk de zod y el de su dominio (unos 28 KB gzip más el dominio) en paralelo
  con la petición; en una red lenta puede alargar esa primera respuesta lo que tarde el chunk en llegar.
- Un esquema se pasa como `xSchemas.NombreSchema`. Escribir mal el nombre lo detecta `tsc` (el objeto solo tiene los esquemas
  que el módulo exporta) y el manifiesto de contratos.
- Un componente que necesita parsear con un esquema fuera de `apiFetch` lo pide con `await xSchemas.X.load()`
  (`OwnerAvatarEditor`).
