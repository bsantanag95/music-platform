# Rendimiento del frontend

Auditoría del 2026-12-04 sobre el build de producción (`next build` + `next start`), con la base real. Cubre Core Web Vitals
(LCP, INP, CLS), tamaño de JavaScript por ruta, imágenes, fuentes y manejadores de eventos. Las reglas que salen de aquí están
en `docs/02-architecture/conventions.md` (sección "Rendimiento del frontend").

## Cómo se midió

- **Navegador:** Edge sin interfaz (Playwright) con viewport móvil de 412×915, DPR 2, CPU ×4 más lenta (`Emulation.setCPUThrottlingRate`)
  y red local sin limitar. Los valores se leen de `PerformanceObserver` con `buffered: true`: `largest-contentful-paint`, `layout-shift`
  (sin los que siguen a una interacción), `longtask` (TBT = suma de lo que pasa de 50 ms) y la navegación (TTFB).
- **Causa de cada desplazamiento (CLS):** `LayoutShift.sources` (nodo, rectángulo previo y actual). Para separar causas se repite
  la carga bloqueando las fuentes (`*.woff2`) o el JavaScript (`*.js`): si el desplazamiento desaparece sin fuentes es el cambio de
  fuente; si desaparece sin JS es la hidratación o el streaming.
- **JavaScript por ruta:** la columna "First Load JS" de `next build` y, por chunk, `.next/app-build-manifest.json` con los tamaños en
  gzip. Para saber por qué un módulo entra en el layout se recorre el grafo de imports estáticos desde `src/app/[locale]/layout.tsx`.
- El panel del navegador integrado no sirve para LCP si está oculto: el navegador no registra LCP en una pestaña en segundo plano.

## Resultados

Móvil, CPU ×4. Antes → después de los cambios de esta auditoría.

| Página | LCP | CLS | JS transferido |
| --- | --- | --- | --- |
| Inicio | 3,7 s → 3,4 s (texto) | 0,001 → 0 | 276 → 265 KB |
| Artista (Deep Purple) | 1,1 s → 1,0 s | **0,248 → 0** | 288 → 279 KB |
| Álbum | **6,1 s → 1,0 s** (portada) | 0,004 → 0 | 286 → 279 KB |
| Canción | 0,8 s → 0,5 s | 0,001 | 268 → 258 KB |
| Búsqueda | 2,2 s → 2,3 s | 0 | 269 → 260 KB |
| Perfil (sin contenido público) | 1,8 s → 1,6 s | 0,089 (sin cambios, ver pendientes) | 260 → 244 KB |
| Explorar | 0,6 s | 0,009 | 276 → 265 KB |
| Listas | 0,7 s → 0,6 s | hasta **0,092 → 0** | 242 → 221 KB |

"First Load JS" de `next build`: Inicio 260 → 251 KB, perfil 239 → 219 KB; las demás rutas bajan entre 1 y 10 KB. El TBT con CPU ×4
está entre 0,6 y 1,1 s en todas las páginas: es la hidratación del layout común (ver pendientes). El INP no se puede medir sin
interacciones reales; los manejadores que corren en cada `scroll` se revisaron a mano (abajo).

## Qué se cambió

- **Portada del álbum y de la canción con `priority`** (`AlbumCover`). La portada es el LCP del álbum y salía con `loading="lazy"`:
  el navegador no la pedía hasta tener el diseño (la petición empezaba a 1,7 s). Ahora se pide con la página.
- **Respaldo monoespaciado real para IBM Plex Mono** (`src/app/[locale]/layout.tsx`). next/font calcula un Arial con `size-adjust`
  que iguala el ancho medio pero no el de cada carácter. Las fichas en `font-data` (artista: alineación, enlaces, premios) cortaban
  las líneas en otro punto al llegar la fuente, la ficha perdía una línea y la portada saltaba (0,12 de CLS). Casi todas las
  monoespaciadas del sistema avanzan 0,6 em por carácter, como Plex Mono, así que el respaldo es `"Courier New", monospace` sin
  ajuste. Con y sin la fuente web las alturas son ahora idénticas.
- **Ancho en `rem` y no en `ch`** en la invitación a seguir del artista. El `ch` depende de la fuente: la frase pasaba de dos a tres
  líneas al cargar Source Serif (otro 0,12 de CLS).
- **Listas: barra de filtros sin `Suspense`.** Con `fallback={null}` la barra llegaba en un trozo posterior del stream y los resultados
  se pintaban 196 px más arriba antes de saltar. La página es dinámica: `useSearchParams` no necesita el límite.
- **Diálogo "+ Añadir" con carga diferida** (`LazyQuickActionsDialog`, `next/dynamic`). El diálogo y sus nueve paneles se importaban
  desde el Header y entraban en el JavaScript inicial de todas las páginas. Todos sus disparadores lo montan al abrirlo, así que su
  código se pide entonces; el botón del Header lo adelanta al acercar el puntero o enfocarlo para que el primer clic no espere.
- **Barras de anclas fijas con un cálculo por cuadro** (`StickyJumpNav` en las ceremonias, `ProfileAnchors` en el perfil). Leían la
  posición de todas las anclas en cada evento `scroll`, que llega varias veces por cuadro; ahora se agrupan con `requestAnimationFrame`.

## Lo que ya estaba bien y se dejó como está

- **Imágenes:** un solo envoltorio de `next/image` (`AppImage`); miniaturas de 250 px con `sizes`; `priority` en las primeras
  portadas de los estantes personales y de los resultados de búsqueda; las imágenes propias (espejo de carátulas, avatares, fondo de Inicio) se guardan ya en WebP y se sirven
  sin pasar por el optimizador. Los `<img>` sueltos solo están en las láminas que renderiza Satori, donde no aplica `next/image`.
- **Debounce** en todos los buscadores y filtros con texto (búsqueda, selectores de género y listas, barras de filtros).
- **Virtualización:** la página más grande medida (artista con discografía larga) tiene unos 1.250 nodos DOM; ninguna lista llega a
  miles de filas en una sola página (todas paginan). No hace falta virtualizar.
- **Web Workers:** no hay cálculo pesado en el cliente que lo justifique.

## Esquemas por dominio y zod fuera del layout (2026-12-05)

Segunda pasada sobre el pendiente principal de la auditoría. Antes, `src/lib/api/schemas.ts` (unas 3.970 líneas) era un solo
módulo: cualquier importador evaluaba todos sus `z.object(...)` (llamadas en el nivel superior, que el minificador no puede
quitar) y el Header lo importaba de forma estática por tres caminos, así que zod y todos los esquemas entraban en el JavaScript
inicial de todas las páginas.

**Por qué llegaban al layout** (grafo de imports estáticos desde `src/app/[locale]/layout.tsx`):

- `Header` → `LogoutResponseSchema` (cerrar sesión).
- `Header` → `NotificationBell` → `notifications/api.ts` (contador, marcar visto) y `NotificationPanel` → `NotificationRow`.
- `Header` → `HeaderSearch` → `ScopedSearchField` → `@/lib/api/catalog` (`getSearchSuggestions`), que importa a su vez los
  esquemas del catálogo y de perfiles.
- `apiFetch` (`src/lib/api/client.ts`) → `ApiErrorSchema` para leer el cuerpo de error.

**Qué se cambió:**

- `schemas.ts` se partió en 25 módulos por dominio en `src/lib/api/schemas/` (`catalog`, `search`, `lists`, `profiles`,
  `notifications`, `concerts`…; lo compartido en `common.ts`). Sin barril: con `export *` webpack evaluaría todos los módulos
  igual (no hay `sideEffects: false` y los esquemas son llamadas). Los 474 importadores piden su módulo.
- `apiFetch` no importa ningún esquema: lee `{ error, code }` con `readApiErrorBody` sobre `ERROR_CODES`
  (`src/lib/api/error-codes.ts`, sin zod), del que se construye `ErrorCodeSchema`.
- Los tres caminos del Header se cargan con `import()` al usarse: el esquema de cerrar sesión al pulsar el botón; las llamadas
  de la campana al refrescar el contador o abrirla (el contador inicial lo manda el servidor) y el panel con `next/dynamic`; el
  cliente del catálogo al abrir el desplegable del buscador (antes del primer debounce, así que la sugerencia no espera más).
- La lista de zonas horarias (`Intl.supportedValuesOf`, unas 400 ordenadas) se arma la primera vez que se pide
  (`getTimezones`), no al importar `src/lib/music-identity.ts`, que importan los esquemas de cuenta y perfil.
- `src/app/[locale]/layout-client-imports.test.ts` falla si un módulo de cliente del layout vuelve a importar zod o un esquema.

**Resultados** (`next build`; gzip nivel 9 de los chunks de `.next/app-build-manifest.json`; "carga inicial" = chunks comunes
+ layout + página):

| | Antes | Después |
| --- | --- | --- |
| Layout `/[locale]` (todas las páginas) | 204,5 KB | **154,7 KB** (sin zod) |
| Inicio | 263,7 KB | 256,9 KB |
| Álbum | 237,0 KB | 230,8 KB |
| Artista | 253,5 KB | 248,4 KB |
| Búsqueda | 258,3 KB | 252,5 KB |
| Canción | 257,1 KB | 253,0 KB |
| Listas | 219,8 KB | 201,2 KB |
| Mis valoraciones | 221,1 KB | 207,1 KB |
| Perfil | 242,3 KB | 232,3 KB |

Las páginas que no validan nada en el cliente (Acerca de, legales, ajustes de red…) ya no descargan zod: unos 50 KB gzip menos.
Las que sí lo usan lo cargan en su propio chunk junto a sus esquemas, y bajan entre 4 y 19 KB porque dejan de cargar los de los
demás dominios. En la columna "First Load JS" de `next build`, 79 de las 104 rutas de `[locale]` bajan (hasta 16 KB), 12 quedan igual y 13 suben
1 KB (los envoltorios de `import()`). El TBT con CPU ×4 no se volvió a medir en el navegador.

**Lo que el manifiesto no muestra.** En el navegador, `/about` (que no usa zod) descarga igual 257 KB gzip de JavaScript en 31
scripts, entre ellos el chunk de zod y la página de Inicio. La causa no es este cambio: en el manifiesto de referencias de cliente
(`.next/server/app/[locale]/about/page_client-reference-manifest.js`), `NextIntlClientProvider` de next-intl lleva la lista de
chunks del grupo de la página de Inicio, y el layout lo renderiza en todas las páginas (`ClientMessages`, ADR 0048). Es la única
referencia del layout con ese problema. Se resolvió en la sección siguiente.

## Referencias de cliente compartidas con Inicio (2026-12-05)

**Causa.** El plugin del manifiesto de Next 15.5 con webpack (`flight-manifest-plugin.js`) arma el manifiesto de referencias de
cliente de cada página fundiendo con `Object.assign` los de todas las entradas de su "grupo" y de los grupos superiores
(`entryNameToGroupName`: quita `/page`, los grupos `(…)`, los slots `@…` y los comodines). El layout de `[locale]`, su
`not-found`, su `error`, la ruta comodín `[...unknown]` y la página de Inicio caen todos en el grupo `app/[locale]`, y cada
entrada anota para cada referencia que encuentra los chunks de *su* entrada. Si el layout e Inicio comparten una referencia,
la de Inicio se funde después y gana. Una página la pisa solo si ella misma también la usa: `/about` no renderiza ningún
`NextIntlClientProvider`, así que se quedaba con la lista de Inicio (su página y zod). Había dos referencias así:

- `NextIntlClientProvider` de next-intl: el layout lo renderiza con `<ClientMessages scope="layout">`, y Inicio pasa por el
  mismo módulo `src/i18n/client-messages.tsx` con `withClientMessages`. Afectaba a todas las páginas.
- `Link` de next-intl (`BaseLink`): el pie (componente de servidor) y la página de no encontrado lo usan, e Inicio también.
  Afectaba a las páginas que no usan `Link` desde el servidor (16, entre ellas la de no encontrado y varias de `/me`).

**Qué se cambió:**

- El proveedor del layout raíz pasó a `src/i18n/layout-client-messages.tsx`, que solo importa el layout, y renderiza un módulo
  cliente propio, `LayoutMessagesProvider.tsx`. Le pasa locale, zona y `now` leídos con `next-intl/server`, lo mismo que hacía el
  proveedor de servidor de next-intl. `client-messages.tsx` queda solo para las páginas y layouts anidados (`NestedMessages`).
- El pie y la página de no encontrado enlazan con `ShellLink` (`src/components/layout/ShellLink.tsx`), un `Link` en un módulo
  cliente propio.
- `src/app/[locale]/layout-client-imports.test.ts` busca los archivos de ruta del grupo de Inicio con la misma regla que Next y
  falla si alguno comparte con Inicio una referencia de cliente (un módulo "use client" o `next-intl`, `next-intl/navigation`,
  `next/link`, `next/image`… importados desde el servidor).

**Resultados** (navegador, `next start` sobre el build de producción, sin sesión; suma de `encodedBodySize` de los scripts de
`performance.getEntriesByType("resource")`, gzip; base: rama `feature/split-api-schemas`):

| | Antes | Después |
| --- | --- | --- |
| `/es/about` | 32 scripts, 258,9 KB (Inicio y zod) | **16 scripts, 157,6 KB** (sin Inicio ni zod) |
| `/es/privacy` | igual que `/about` | 16 scripts, 157,6 KB |
| Página de no encontrado | 31 scripts, 258,6 KB (Inicio y zod) | **15 scripts, 157,3 KB** |
| `/es/lists` | 19 scripts, 202,8 KB (usa zod) | 20 scripts, 204,0 KB |
| Inicio | 31 scripts, 258,5 KB | 32 scripts, 259,7 KB |

Las páginas que no usan zod bajan unos 100 KB gzip y la mitad de los scripts: ahora reciben lo que el manifiesto de
`next build` dice. `/lists` e Inicio suben un script (~1 KB): los dos módulos cliente nuevos del layout.

## Decisiones

- **Sin AVIF.** El optimizador solo procesa carátulas de Cover Art Archive y fotos de Commons, todas miniaturas de 250 px. AVIF
  ahorraría unos pocos KB por imagen a cambio de una codificación varias veces más cara en CPU del servidor en cada miniatura nueva,
  y las imágenes propias ya están en WebP. Se revisa si algún día se sirven imágenes grandes.
- **Zod se queda en el cliente, pero no en el layout.** `apiFetch` sigue validando cada respuesta con el esquema de su dominio; zod
  carga con la primera pantalla que lo usa, no en el JavaScript común (sección anterior).

## Pendientes

- **Volver a medir el TBT de hidratación** con CPU ×4 tras sacar zod del layout (2026-12-05); no se midió en el navegador.
- **Perfil sin contenido público: CLS 0,089.** Seis secciones en streaming muestran un esqueleto de 96 px y luego no renderizan nada;
  el aviso "Nada público por ahora" sube al resolverse. Está bajo el umbral de 0,1, pero un perfil con muchas secciones vacías podría
  pasarlo. La solución es saber qué secciones tienen contenido antes de reservarles espacio.
- Hay unos 20 anchos más en `ch` (`max-w-[60ch]` en párrafos). En texto corrido no mueven el diseño de forma apreciable; se corrigen si
  una medición los señala.
