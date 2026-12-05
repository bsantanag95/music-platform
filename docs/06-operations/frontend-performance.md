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

## Decisiones

- **Sin AVIF.** El optimizador solo procesa carátulas de Cover Art Archive y fotos de Commons, todas miniaturas de 250 px. AVIF
  ahorraría unos pocos KB por imagen a cambio de una codificación varias veces más cara en CPU del servidor en cada miniatura nueva,
  y las imágenes propias ya están en WebP. Se revisa si algún día se sirven imágenes grandes.
- **Zod se queda en el cliente.** `src/lib/api/schemas.ts` (unas 3.900 líneas) más zod pesan unos 45 KB gzip en el layout común,
  porque `apiFetch` valida cada respuesta. Sacarlo exige separar los esquemas por dominio y cargarlos con cada pantalla: es un cambio
  estructural, no un ajuste, y queda como pendiente.

## Pendientes

- **Partir `schemas.ts` por dominio** para que cada ruta cargue solo los esquemas que usa (unos 45 KB gzip del layout común). Es lo
  que más bajaría el TBT de hidratación en móviles lentos.
- **Perfil sin contenido público: CLS 0,089.** Seis secciones en streaming muestran un esqueleto de 96 px y luego no renderizan nada;
  el aviso "Nada público por ahora" sube al resolverse. Está bajo el umbral de 0,1, pero un perfil con muchas secciones vacías podría
  pasarlo. La solución es saber qué secciones tienen contenido antes de reservarles espacio.
- Hay unos 20 anchos más en `ch` (`max-w-[60ch]` en párrafos). En texto corrido no mueven el diseño de forma apreciable; se corrigen si
  una medición los señala.
