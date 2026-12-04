# ADR 0068 — /search y /search/advanced sin `loading.tsx` de ruta

## Estado

Aceptado (2026-12-04, `fix/e2e-search-navigation`). Amplía la regla de la ADR 0022 («las páginas que canonicalizan no pueden
tener `loading.tsx` por encima») a las búsquedas, por otro motivo.

## Contexto

El E2E `e2e/catalog.e2e.ts` («busca un álbum por título…») fallaba de forma intermitente en CI: tras pulsar «Buscar», el
formulario de `/es/search?type=album` quedaba deshabilitado en «Buscando…», la URL no cambiaba y los resultados nunca
aparecían. No era un problema del test: a una persona le pasaba lo mismo, sin salida salvo recargar.

Lo que hace Next 15 (15.5.29, React 19.2 canary que trae dentro) en esa navegación:

1. La carga inicial siembra la caché de prefetch con una entrada `AUTO` cuya clave es el pathname **sin** query
   (`/es/search`). Buscar navega a la misma ruta con otro query (`?type=album&q=…`), así que la navegación reutiliza esa
   entrada como **«aliased»** (`getExistingCacheEntry`), y como la ruta tiene `loading.tsx` aplica
   `handleAliasedPrefetchEntry`: rellena la caché solo con el `loading` y deja el `rsc` de la página en `null`.
2. Al renderizar, el `layout-router` encuentra el segmento sin datos y hace un *lazy fetch* (la petición RSC con el marcador
   `refetch` en `next-router-state-tree`, la que se veía en la traza de CI), suspende la transición y, cuando llega la
   respuesta, la aplica con un `ACTION_SERVER_PATCH` en otra transición.
3. Ese mismo `layout-router` usa `useDeferredValue`, que en una transición abre otra lane; en ella el segmento sigue sin datos
   y React se suspende sobre `unresolvedThenable`, un thenable que no resuelve nunca.

Con un registro de los thenables sobre los que React se suspende (su `pingCache`) y de las colas del estado del router, en el
cuelgue se ve: tres lanes de transición (navegación, la diferida, el parche) **todas suspendidas, sin ping y sin trabajo
programado**; el estado del parche ya tenía el `rsc` de la página; el último intento se había suspendido sobre un chunk de
Flight que después quedó `fulfilled` sin despertar a React. Es una carrera entre transiciones dentro de Next/React, no en el
código de la aplicación. Se reproduce en local con una BD como la de CI (solo la semilla de los E2E) y
`--repeat-each`: 7/40 y 6/20 fallos; con catálogo real y prefetches más lentos, rara vez.

## Decisión

- **`/search` y `/search/advanced` no tienen `loading.tsx`.** Sin `loading` en los datos de la entrada, Next descarta el alias
  (`handleAliasedPrefetchEntry` devuelve `false`) y hace una navegación normal: una sola petición con la página completa, una
  sola transición, sin *lazy fetch* ni `SERVER_PATCH`. Con el cambio: 40/40 en la misma prueba.
- **El esqueleto de resultados va en un `<Suspense>` dentro de la página** (`SearchResultsSkeleton`, variantes `quick` y
  `advanced`), alrededor de la sección del tipo. Sigue habiendo esqueleto al llegar con una consulta (carga directa o desde
  la portada de la búsqueda), y el resto de la página (cabecera, campo, pestañas) se transmite antes que los resultados.
- `src/app/[locale]/(catalog)/search/route-loading.test.ts` falla si se vuelve a agregar un `loading.*` bajo `search/`:
  ningún otro test unitario detecta la regresión.

## Consecuencias

- Al refinar una búsqueda ya resuelta, la página anterior sigue visible (con el formulario en «Buscando…») hasta que llega la
  nueva, en vez de mostrar el esqueleto de página completa. Al llegar desde otra página, la anterior queda visible hasta que
  la nueva empieza a transmitirse; lo que la página espera antes de su `<Suspense>` son consultas locales.
- No se reintenta ni se alarga el timeout del E2E: la causa está en la ruta, no en el test.
- Si una versión futura de Next cambia el router (segment cache en Next 16), puede revisarse; la prueba de la ruta seguirá
  pidiendo que se quite a propósito.
- Otras rutas con `loading.tsx` que se refinan por query en la misma ruta tendrían el mismo riesgo. La única que queda con
  `loading.tsx` es `me/settings/(screens)`, cuyas pantallas cambian de pathname, no de query; las de catálogo ya no lo tienen
  (ADR 0022).
