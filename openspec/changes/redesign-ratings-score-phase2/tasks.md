## 1. API: faceta de la escala y filtro sin afinar

- [x] 1.1 `src/lib/api/schemas.ts`: `untuned: z.boolean().optional()` en `MyRatingsFiltersSchema`; `MyRatingsScaleFacetSchema` (`scores: { value, count }[]`, `levels` con las siete claves de `ScoreLevelId`, `untuned`) dentro de `MyRatingsFacetsSchema` como `scale`
- [x] 1.2 `src/app/api/me/ratings/route.ts`: aceptar `untuned=true` (ausente = sin filtro; otro valor → `400 VALIDATION_ERROR`)
- [x] 1.3 `src/services/ratings/my-ratings.ts`: `untuned` agrega `detailed_score IS NULL` a las condiciones de la lista y de las facetas; ampliar la consulta agrupada de facetas a `(stars, type, detailed_score)`; `deriveRatingFacets` suma por `(stars, type)` como hoy; nueva función pura `deriveScaleFacet(rows, { stars, type })` que filtra por las estrellas y el tipo vigentes y arma `scores`, `levels` y `untuned` con `levelForScore` / `levelForRating`
- [x] 1.4 `src/lib/api/ratings.ts` (`getMyRatings`): enviar `untuned=true` cuando corresponda; `queryKeys.myRatings` lo incluye
- [x] 1.5 Tests: `my-ratings.test.ts` (filtro `untuned`, faceta `scale` con filtros de estrellas y tipo, biblioteca vacía, sin consultas adicionales), `route.test.ts` (`untuned=true` y `untuned=yes` → 400) y test de propiedades de `deriveScaleFacet` (suma de `levels` = suma de `scores` + `untuned` = total; nivel de cada puntaje = `levelForScore`)

## 2. Resumen y ajuste local de la escala

- [x] 2.1 Crear `src/lib/ratings/scale-summary.ts`: `summarizeScale(scores)` → `{ count, mean, median, min, max } | null` (media y mediana redondeadas a entero) y `adjustScale(scale, before, after)` (quita `before`, agrega `after`, en `scores`/`untuned` y su nivel)
- [x] 2.2 Tests de propiedades (`scale-summary.property.test.ts`): `min ≤ median ≤ max`, `min ≤ mean ≤ max`, invariancia al orden, igualdad con el cálculo sobre la lista expandida; `adjustScale(adjustScale(s, null, e), e, null)` devuelve `s`
- [x] 2.3 `ratings-shared.ts`: `adjustFacets` también ajusta `facets.scale` con la misma regla de pertenencia al filtro de estrellas; actualizar `ratings-shared.test.ts`
- [x] 2.4 `bandScores(stars)` compartida (en `src/lib/ratings/`) y usada por `TuneScorePopover`

## 3. «Tu escala»

- [x] 3.1 Crear `src/components/ratings/RatingsScale.tsx`: fila de contadores (lógica de contadores honestos de `RatingsSummary`), cifra media en el color de su nivel con `/100`, mediana y rango, «Aún sin puntajes» sin puntajes, regla 1–100 decorativa (`aria-hidden`; siete tramos, marca por valor con altura según cantidad, línea en la media), leyenda `<ol>` de Muy bajo a Muy alto con cantidad (atenuada en 0; 7 columnas desde `sm`, 4 y 3 en el teléfono), botón «N sin afinar» que abre la bandeja y le pasa el foco, subtítulo «De estos resultados» con filtros que reducen el conjunto; oculta con la biblioteca vacía sin filtros; solo contadores con 0 resultados
- [x] 3.2 Borrar `RatingsSummary.tsx` y `RatingsSummary.test.tsx`; quitar `averageStars` si queda sin uso
- [x] 3.3 `RatingsScale.test.tsx`: escenarios del spec («Ver la escala», «Sin puntajes», «Con filtros», «Sin valoraciones», «Accesible sin la regla»)

## 4. Barra única y panel «Filtros»

- [x] 4.1 `RatingsToolbar.tsx`: una fila con buscador, segmentos de tipo, Ordenar, botón «Filtros» (`aria-expanded`, `aria-controls`, cantidad de filtros del panel, destacado con panel abierto o filtros activos) y el conmutador de modo (solo iconos, con el nombre para lectores de pantalla y como `title`: con nombre visible no cabía en la fila de 864 px); panel en el flujo con Año, Década, Estrellas (Todas y 5 a ½ con su cantidad de `facets.stars`, deshabilitado en 0 salvo el activo) y Agrupar; abierto al cargar si hay filtros del panel; «Limpiar filtros» único (junto al botón con el panel cerrado, dentro del panel abierto, nunca con el estado vacío filtrado)
- [x] 4.2 `MyRatingsList.tsx`: quitar `RatingsSummary` y la fila propia del conmutador; renderizar `RatingsScale`, la bandeja y la barra; pasar `facets.stars` y el conmutador a la barra
- [x] 4.3 Actualizar `RatingsToolbar.test.tsx` y `MyRatingsList.test.tsx` (una fila, panel, filtro de estrellas desde el panel, enlace con filtros abre el panel, URL sin modo ni panel, un solo «Limpiar filtros», sin histograma)

## 5. Bandeja «Por afinar»

- [x] 5.1 Crear `src/components/ratings/TuneTray.tsx`: sección con encabezado-botón «Por afinar · N» (`aria-expanded`, «Afinar ahora»/«Cerrar»), cerrada por defecto, oculta con `untuned = 0`; al abrirse `useQuery` de `getMyRatings(1, 6, { ...filtros, untuned: true, sort: "best" })`; tarjetas con carátula 44 px, título y artista enlazados, estrellas y las diez cifras de `bandScores` (`h-7`, `h-11` con puntero grueso, borde del color del nivel)
- [x] 5.2 Guardar con `saveRating`; al éxito: quitar la tarjeta, `updateLocal(id, entry, before)` (actualiza la lista si está cargada y ajusta facetas siempre), anuncio «Puntaje guardado: {score}», invalidar la consulta de la bandeja, foco a la primera cifra de la siguiente o al encabezado; al fallo, aviso `role="alert"` en la tarjeta sin cambios
- [x] 5.3 `MyRatingsList.updateLocal` acepta `before` opcional para ajustar facetas de una entrada no cargada; el contador de «Tu escala» abre la bandeja y le pasa el foco
- [x] 5.4 `TuneTray.test.tsx` y casos en `MyRatingsList.test.tsx`: abrir, cifras de la banda, afinar (sale, entra la siguiente, contador baja, Ficha del muro actualizada, sin reordenar), desde el contador, respeta filtros, fallo, oculta sin pendientes, sin pedido mientras está cerrada

## 6. Textos

- [x] 6.1 `messages/{es,en}/ratings.json`: claves de «Tu escala», del panel «Filtros», del selector de Estrellas y de la bandeja; retirar `averageLabel`, `histogramLabel` y `histogramBar` si quedan sin uso
- [x] 6.2 `pnpm run i18n:client-messages` y `src/i18n/client-messages.test.ts`
- [x] 6.3 Revisar la Ayuda (`messages/{es,en}/info.json`): si describe el histograma o el filtro de estrellas de Valoraciones, actualizarla en ambos idiomas con su fecha en `src/lib/info-pages.ts` — revisada: la Ayuda no los describe, sin cambios

## 7. Documentación

- [x] 7.1 `docs/04-api/contracts.md`: `GET /api/me/ratings` con `untuned` y `facets.scale`
- [x] 7.2 `docs/05-features/ratings-and-reviews.md`: «Tu escala», barra única con «Filtros», bandeja «Por afinar»; quitar el histograma

## 8. Verificación

- [x] 8.1 `pnpm run typecheck`, `pnpm run lint` y los tests de `src/components/ratings`, `src/lib/ratings`, `src/services/ratings` y `src/app/api/me/ratings`
- [x] 8.2 Contador de consultas por pedido (`DB_QUERY_COUNTER`) de `GET /api/me/ratings`: igual que antes del cambio
- [x] 8.3 `pnpm run verify` sobre el árbol final
- [x] 8.4 Recorrido en el navegador con sesión (worktree con `next dev -p 3100`, BD de scratch): «Tu escala», barra en una fila y panel, bandeja (abrir, afinar, foco, siguiente) a 1440, 1024 y 375 px; teclado; capturas para el resumen. Restaurar en la BD de scratch los puntajes afinados durante la prueba
