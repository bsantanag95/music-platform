## Why

Las Fases 1 y 2 (`redesign-ratings-score-phase1` y `-phase2`, en `main` desde el 2026-12-05) pusieron el puntaje 1–100
como protagonista de `/me/ratings`: la Ficha de siete niveles en el muro, el afinado en el lugar, «Tu escala», la
barra única y la bandeja «Por afinar». Pero solo el modo Gráfico habla ese idioma. Detallada e Índice siguen
mostrando el puntaje como `86/100` en gris y lo no afinado como un guion `—` que abre el diálogo: en esos dos modos
no hay color, ni nombre de nivel, ni afinado en el lugar. Son además dos modos de fila casi iguales (uno con
carátula y estrellas editables, el otro una tabla sin carátula) que la persona tiene que elegir entre sí, y el
conmutador de tres modos no cabía con su nombre en la barra única de la Fase 2: quedó solo con iconos.

El mockup D (`mockups/me-ratings-2026-12/d-color.html`, vista «Lista») une los dos en una sola fila: número de
posición, carátula, título y detalle, estrellas, y a la derecha la Ficha del nivel con su nombre y una mini regla de
diez marcas que dice dónde cae el puntaje dentro de la banda de sus estrellas. La persona decidió (2026-12-04) que
los modos sean dos, Muro y Lista, con Índice fundido en Lista.

Este cambio es la **Fase 3 de 4** del rediseño (plan en `design.md` del cambio archivado
`2026-12-05-redesign-ratings-score-phase1`).

## What Changes

- **Dos modos: Muro y Lista.** El conmutador pasa de tres opciones (Detallada, Índice, Gráfico) a dos, Muro (el
  actual Gráfico, por defecto) y Lista, y recupera el nombre visible de cada modo. La preferencia guardada se migra
  sin pedir nada: `graphic` → Muro; `detailed` e `index` → Lista.
- **Lista** (nueva, reemplaza a Detallada e Índice): una lista ordenada con una fila por valoración: el número de
  posición (solo con el orden «Mejor nota»), la carátula, el título enlazado con el artista, el tipo y el año según
  la agrupación, las estrellas (editables desde `sm`, como en Detallada) y, a la derecha, la Ficha del puntaje en el
  color de su nivel con el nombre del nivel y la mini regla de diez marcas de la banda. Sin puntaje, la Ficha
  punteada con «afinar» y la banda, que abre el selector de afinado en el lugar, igual que en el muro. En el
  teléfono la fila se compacta a carátula, título y Ficha.
- **Removido**: los modos Detallada e Índice (`RatingsDetailed`, `RatingsIndex`, `MyRatingRow`) y el guion «Sin
  afinar» con su botón (`RatingScore`): la marca de lo no afinado es la Ficha punteada en los dos modos.
- **Ancho de la página**: pasa de `max-w-4xl` (896 px) a `max-w-6xl` (1152 px), el mismo en los dos modos; el muro
  suma una sexta columna en pantallas muy anchas.
- **Sin cambios de API ni de datos.**

## Capabilities

### New Capabilities
(ninguna)

### Modified Capabilities
- `my-ratings-view-modes`: dos modos (Muro y Lista) con migración de la preferencia; el modo Lista reemplaza a
  Detallada e Índice; el modo Gráfico pasa a llamarse Muro; ancho único más amplio; datos no repetidos y áreas
  táctiles referidos a los dos modos.
- `my-ratings-library`: la edición en la fila y la marca «Sin afinar» se describen con la Ficha en los dos modos
  (afinado en el lugar también desde la Lista; estrellas editables en la fila de la Lista).
- `rating-display`: el escenario del puntaje como dato principal de «Mis valoraciones» vale para los dos modos.

## Impact

- **Código**: `src/components/ratings/` — nuevo `RatingsList.tsx` (fila de la Lista) y `ScoreBandRuler.tsx` (mini
  regla); `rating-view-mode.ts` y `use-rating-view-mode.ts` (vocabulario `wall`/`list` y migración);
  `RatingsModeSwitcher.tsx` (dos modos con nombre); `MyRatingsList.tsx`, `RatingsGraphic.tsx` (→ muro), página
  `src/app/[locale]/me/ratings/page.tsx` (ancho). Se borran `RatingsDetailed.tsx`, `RatingsIndex.tsx`,
  `MyRatingRow.tsx` y `RatingScore.tsx` con sus tests.
- **Textos**: `messages/{es,en}/ratings.json` (nombres de modo, etiquetas de la fila; se retiran las de Índice y el
  guion) y `src/i18n/client-messages.json`.
- **Docs**: `docs/05-features/ratings-and-reviews.md`. La Ayuda no describe los modos de Valoraciones (revisado en
  la Fase 2); se vuelve a comprobar.
- **Sin** migraciones, cambios de API ni dependencias nuevas.
