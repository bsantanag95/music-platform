## Why

Hoy cada medio punto de estrellas ocupa una banda fija de 10 puntos del puntaje detallado (½★ = 1–10 … 5★ = 91–100).
Eso deja las notas "aceptables" en números que se leen como reprobados (3★ = 51–60) y gasta la misma precisión en
la parte baja, donde casi nadie distingue un 14 de un 17, que en la alta, donde cada punto importa. La escala debe
dar más resolución cuanto más alta es la nota, como las escalas logarítmicas: bandas angostas arriba y anchas abajo.

## What Changes

- **BREAKING (datos):** nuevas bandas estrellas↔puntaje, angostas arriba y anchas abajo:

  | Estrellas | Puntaje | Ancho |
  |---|---|---|
  | 5 | 96–100 | 5 |
  | 4,5 | 91–95 | 5 |
  | 4 | 86–90 | 5 |
  | 3,5 | 81–85 | 5 |
  | 3 | 71–80 | 10 |
  | 2,5 | 61–70 | 10 |
  | 2 | 51–60 | 10 |
  | 1,5 | 36–50 | 15 |
  | 1 | 21–35 | 15 |
  | ½ | 1–20 | 20 |

- La coherencia estrellas↔puntaje sigue garantizada por un `CHECK` en la base, ahora contra la tabla nueva.
- Una migración **reescala** cada puntaje existente dentro de su banda, conservando las estrellas (lo que ven los
  demás) y la posición relativa del número en la banda (4★ con 78 → 4★ con 89). Las valoraciones solo con estrellas
  no cambian. La migración no mueve `rating.updated_at`, así que no genera actividad en el feed.
- Derivar estrellas desde el puntaje deja de ser `⌈puntaje / 10⌉ / 2` y pasa a ser la búsqueda en la tabla.
- Los siete niveles de color se realinean para que cada banda caiga entera en un nivel: Muy alto 91–100, Alto 81–90,
  Medio alto 71–80, Medio 61–70, Medio bajo 51–60, Bajo 21–50, Muy bajo 1–20. La escala de la casa (Láminas,
  imágenes, tier lists) los hereda.
- Donde el código convertía estrellas a la escala 1–100 con `× 20` (curva de discografía, Lámina del año, tier de
  comunidad del artista), pasa a usar el máximo de la banda de esas estrellas; una media de estrellas de la comunidad
  se lleva a 1–100 interpolando entre los puntos medios de las bandas.

## Goals

- Escala no lineal estrellas↔1–100, con la misma regla en base, servidor e interfaz.
- Ninguna valoración pública cambia de estrellas por la migración.
- Las superficies que muestran bandas (diálogo del puntaje, selector para afinar, mini regla, leyendas) muestran
  los rangos nuevos sin suponer diez cifras por banda.

## Non-Goals

- No cambia el paso de las estrellas (½ a 5 de a ½) ni que el puntaje sea opcional.
- No se introducen medias ni histogramas del puntaje detallado de la comunidad.
- No se reubican ítems de tier lists ya guardadas: su nivel es decisión de la persona.
- No cambian los colores de los niveles, solo sus rangos.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `detailed-score`: bandas no lineales y derivación por tabla; migración que reescala los puntajes existentes.
- `score-levels`: rangos de los siete niveles realineados a las bandas nuevas.
- `share-images`: tramos de la escala de la casa con los rangos nuevos.
- `tier-laminas`: prellenado por los tramos nuevos.
- `artist-community-tier`: la media de estrellas se lleva a 1–100 por interpolación entre puntos medios de banda, no `× 20`.
- `album-personal-panel`: el deslizador y la tabla de tramos del diálogo usan las bandas nuevas.
- `header-quick-actions`: el deslizador de Valorar se limita a la banda nueva.
- `my-ratings-library`: la Ficha "afinar" muestra la banda nueva.
- `my-ratings-view-modes`: la Ficha y la mini regla muestran la banda nueva, con una marca por cifra (5 a 20).
- `album-review`: la coherencia de `stars`/`detailedScore` en la reseña es contra la banda nueva.

## Impact

- Base: migración `0111_nonlinear_score_bands.sql` (reescalado + `CHECK` nuevo + función de bandas).
- Código: `src/lib/rating-range.ts`, `src/lib/ratings/score-levels.ts`, `src/lib/share/score-scale.ts` (sube
  `SCORE_SCALE_VERSION`), `src/lib/laminas/tiers.ts`, `src/lib/laminas/discography.ts`, `src/services/laminas/year.ts`,
  `src/services/share/frame/DiscographyFrame.tsx`, la página del artista del usuario, componentes de afinado y la
  semilla `scripts/seed-home.ts`.
- API: sin cambios de forma; cambia qué combinaciones `stars`/`detailedScore` son válidas (`INVALID_RATING`).
- Docs: `business-rules.md`, `ratings-and-reviews.md`, `contracts.md`, `sql-model.md`, ADR nuevo, Ayuda en
  `messages/{es,en}/info.json`.
