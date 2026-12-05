## Why

La Fase 1 (`redesign-ratings-score-phase1`, en `main` desde el 2026-12-05) puso el puntaje 1–100 como protagonista
del muro con la Ficha de siete niveles y el afinado en el lugar. La cabecera de `/me/ratings` sigue hablando solo en
estrellas: un promedio («Promedio 4,2★») y un histograma de diez barras de media estrella que además filtra. No dice
cómo usa la persona la escala 1–100, cuántas valoraciones le falta afinar ni cuáles. Y antes de la primera carátula hay 24
controles (histograma, buscador, segmentos y cuatro selectores en dos filas): 463 px en escritorio y 688 px en el
teléfono (auditoría del 2026-12-04, `mockups/me-ratings-2026-12/index.html`).

La persona eligió el mockup D (`d-color.html`), que para esta zona trae tres piezas: «Tu escala» en la cabecera,
una barra única con un botón «Filtros» y la bandeja plegable «Por afinar». Decidió además que Año, Década,
Estrellas y Agrupar vayan dentro de «Filtros» y que el histograma desaparezca.

Este cambio es la **Fase 2 de 4** del rediseño (plan en `design.md` del cambio archivado
`2026-12-05-redesign-ratings-score-phase1`).

## What Changes

- **«Tu escala»** reemplaza al promedio de estrellas y al histograma bajo el título: el puntaje medio del conjunto
  visible en el color de su nivel, con mediana y rango; una regla 1–100 pintada por los siete niveles, con una marca
  por cada valor de puntaje usado (más alta cuantas más valoraciones lo tienen) y la línea de la media; la leyenda de
  los siete niveles con cuántas valoraciones caen en cada uno (las no afinadas cuentan en el nivel de su banda de
  estrellas); y el contador de lo no afinado, que abre la bandeja. Se actualiza en el lugar al afinar, editar o
  borrar, sin recargar la lista.
- **Barra única**: buscador, segmentos de tipo, orden, botón «Filtros» y conmutador de modo en una sola fila en
  escritorio. «Filtros» despliega un panel (no modal) con Año, Década, Estrellas (un selector de ½ a 5 con la
  cantidad de cada valor) y Agrupar; el botón muestra cuántos filtros hay activos. «Limpiar filtros» se conserva
  con su regla de un solo control visible.
- **Removido**: el histograma de estrellas y el promedio de estrellas de la cabecera. El filtro de estrellas pasa
  al panel de «Filtros».
- **Bandeja «Por afinar»**: plegable, cerrada por defecto y oculta si no hay nada sin afinar. Al abrirla muestra
  hasta seis valoraciones sin puntaje del conjunto visible, de la mejor nota a la peor, cada una con sus diez cifras
  de la banda de sus estrellas. Elegir una guarda el puntaje, la quita de la bandeja, la actualiza en la lista sin
  reordenar y ajusta «Tu escala»; la bandeja se rellena con la siguiente.
- **API `GET /api/me/ratings`** (campos y parámetro aditivos): faceta `facets.scale` con los puntajes usados
  (`{ value, count }`), la cantidad por nivel y el total sin afinar, calculada con todos los filtros vigentes y en la
  misma consulta agrupada que las demás facetas; y el filtro `untuned=true` (solo valoraciones sin puntaje) para la
  bandeja.

## Capabilities

### New Capabilities
- Ninguna.

### Modified Capabilities
- `my-ratings-view-modes`: el resumen con promedio e histograma de estrellas se reemplaza por «Tu escala»; la barra
  de filtros pasa a una barra única con el panel «Filtros» (el filtro de estrellas deja de ser el histograma); las
  áreas táctiles con puntero grueso dejan de nombrar las barras del histograma e incluyen el botón «Filtros» y las
  cifras de la bandeja.
- `my-ratings-library`: nuevo filtro `untuned` en la API, nueva faceta de la escala y la bandeja «Por afinar».

## Goals / Non-Goals

**Goals:**
- Que la cabecera describa la escala 1–100 de la persona (media, dispersión, niveles, pendientes) con la misma
  paleta que las Fichas.
- Bajar los controles antes de la primera valoración a una fila, sin perder ningún filtro.
- Dar un lugar concreto para afinar lo pendiente, empezando por lo que más importa (lo mejor valorado).

**Non-Goals:**
- Fase 3 (Lista y dos modos): Detallada e Índice siguen como están, con sus guiones de «Sin afinar»; el conmutador
  sigue con tres modos.
- Fase 4 (láminas y tier lists a siete tramos).
- Filtrar por nivel desde la leyenda o la regla de «Tu escala» (son informativas en esta fase).
- Barra de herramientas fija (`sticky`) al hacer scroll.
- Cambiar el ancho único de la página.

## Impact

- **Código**: `src/services/ratings/my-ratings.ts` (filtro `untuned`, faceta `scale` en la consulta agrupada),
  `src/app/api/me/ratings/route.ts`, `src/lib/api/schemas.ts`, `src/lib/api/ratings.ts`; nuevos `RatingsScale.tsx`,
  `RatingsFiltersPanel` (dentro de la barra) y `TuneTray.tsx`; `RatingsToolbar.tsx`, `MyRatingsList.tsx` y
  `ratings-shared.ts` (ajuste local de la faceta); se borra `RatingsSummary.tsx` y su test. Funciones puras nuevas
  para resumir la escala (media, mediana, rango) con tests de propiedades. `TuneScorePopover` comparte con la
  bandeja la lista de cifras de la banda.
- **API**: aditivo y compatible (`facets.scale`, `untuned`); `docs/04-api/contracts.md` se actualiza.
- **Datos**: sin migraciones. Ninguna consulta nueva por pedido: la faceta sale de la consulta agrupada existente,
  ampliada con el puntaje.
- **Textos**: claves nuevas en `messages/{es,en}/ratings.json`; se retiran las del histograma y el promedio de
  estrellas; `pnpm run i18n:client-messages`.
- **Docs**: `docs/05-features/ratings-and-reviews.md`, `docs/04-api/contracts.md`. Ayuda: revisar si describe el
  histograma o el filtro de estrellas.
