## Why

En `/me/ratings` el puntaje 1–100 es el dato más chico de la página (mono de 12 px, menor que el título) aunque es lo
más personal que guarda y lo único que desempata lo que las estrellas empatan (la biblioteca de prueba tiene 12
valoraciones de 5★). Sin puntaje solo se ve un guion, que no invita a afinar. La persona eligió el mockup D
(`mockups/me-ratings-2026-12/d-color.html`, 2026-12-04): el puntaje como protagonista en el muro, con una insignia
«Ficha» coloreada según una escala de siete niveles (paleta «contraste»), sabiendo que contradice la regla actual
de no codificar la nota por color.

Este cambio es la **Fase 1 de 4** del rediseño (el plan completo está en `design.md`): la escala de niveles, las
excepciones de spec y la Ficha en el muro, con el afinado en el lugar.

## What Changes

- **Escala de siete niveles del puntaje** en un único módulo (`src/lib/ratings/score-levels.ts`): Muy alto 91–100,
  Alto 81–90, Medio alto 71–80, Medio 61–70, Medio bajo 41–60, Bajo 21–40 y Muy bajo 1–20, alineados con las
  bandas de estrellas. Paleta «contraste» con un color por nivel y un tono de número con contraste ≥ 4,5:1
  verificado por test. Una valoración sin puntaje toma el nivel de su banda de estrellas.
- **Excepción acotada a «Mis valoraciones»** en `rating-display` y `detailed-score`: ahí el puntaje es el dato
  principal y se colorea según su nivel; las estrellas siguen visibles junto a él. El resto de la plataforma no
  cambia (sigue sin color por valor y con las estrellas como protagonistas).
- **Ficha en el modo Gráfico**: insignia cuadrada sobre la esquina inferior izquierda de la carátula con el
  puntaje grande en el color de su nivel; el nombre del nivel aparece en la leyenda. Reemplaza al número pequeño
  de la leyenda. Activarla abre el diálogo de puntaje, como hoy.
- **Afinar en el lugar**: sin puntaje, la Ficha es un recuadro punteado del color del nivel de sus estrellas con
  «afinar» y la banda (`91–100`). Al activarla se abren las diez cifras de esa banda; elegir una guarda el puntaje
  sin abrir el diálogo, y un enlace «Más opciones» abre el diálogo completo.
- **Pared más ancha por carátula**: la grilla pasa a 2 → 3 → 4 → 5 columnas (hoy 3 → 6) para que la Ficha no tape
  la carátula; el ancho único de la página no cambia en esta fase.
- **Removido**: el requisito de «sin overlay ni botones sobre la carátula» del modo Gráfico (la Ficha es un botón
  sobre el arte) y el guion `—` en el modo Gráfico (Detallada e Índice lo conservan hasta la Fase 3).

## Goals

- Que el puntaje se lea primero en el muro y que su nivel se reconozca de un vistazo.
- Que lo que no tiene puntaje invite a afinar y se pueda afinar sin salir del muro.
- Una sola fuente de verdad para niveles, rangos y colores, con contraste comprobado.

## Non-Goals

- «Tu escala», la barra única con «Filtros» y la bandeja «Por afinar» (Fase 2).
- La vista Lista, la fusión de Detallada e Índice y el paso de tres modos a dos (Fase 3).
- Llevar las láminas y las tier lists a siete tramos (Fase 4): `src/lib/share/score-scale.ts` no cambia aquí.
- Colorear la nota fuera de `/me/ratings` (decisión de la persona: solo «Mis valoraciones»).

## Capabilities

### New Capabilities
- `score-levels`: escala de siete niveles del puntaje 1–100 (rangos alineados con las estrellas, nombres, paleta y
  contraste, nivel de una valoración sin puntaje) y dónde se usa.

### Modified Capabilities
- `rating-display`: la nota sigue representándose con estrellas, pero en «Mis valoraciones» el puntaje es el dato
  principal y se colorea por nivel (excepciones a «La nota no se codifica con color», a «secundario a las
  estrellas» y a la prohibición de chips numéricos).
- `detailed-score`: las estrellas dejan de ser protagonistas en «Mis valoraciones» cuando hay puntaje.
- `my-ratings-view-modes`: el modo Gráfico muestra la Ficha sobre la carátula, el nivel en la leyenda y una grilla
  de hasta cinco columnas.
- `my-ratings-library`: afinar en el lugar desde el muro (selector de banda) y la marca «Sin afinar» del muro pasa a
  ser la Ficha punteada con la banda.

## Impact

- Código: `src/lib/ratings/score-levels.ts` (nuevo) y su test; `src/components/ratings/RatingTile.tsx`,
  `RatingsGraphic.tsx`, nuevo `RatingLevelBadge.tsx` y `TuneScorePopover.tsx`; `MyRatingsList.tsx` (actualizar la
  entrada tras afinar); mensajes `messages/{es,en}/ratings.json` (+ `pnpm run i18n:client-messages`).
- API: ninguna nueva; afinar usa `PUT /api/catalog/{target}/{id}/ratings` con `{ stars, detailedScore }`, que ya
  valida la coherencia.
- Docs: `docs/05-features/ratings-and-reviews.md` (la viñeta «Sin color» y la pared), `DESIGN.md` (paleta de niveles
  y The Rarity Rule). Páginas informativas: sin cambios (la Ayuda no describe la presentación de la biblioteca).
- Sin migraciones ni dependencias nuevas.
