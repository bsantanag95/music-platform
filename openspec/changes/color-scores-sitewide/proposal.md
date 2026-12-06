## Why

Tras el rediseño de `/me/ratings` (Fases 1–4, en `main` desde el 2026-12-06) el puntaje 1–100 tiene color por nivel solo
en la biblioteca propia, las Láminas y las imágenes. En el resto de la plataforma (panel del álbum, feed, perfiles,
Inicio) el mismo `86/100` aparece en un tono neutro, así que una nota no se lee igual en todas partes. Además, la paleta
«contraste» (dorado, verde oliva, verde agua, azul, violeta, naranja, rojo) no se lee como una escala de mejor a peor
sin mirar la leyenda.

La persona decidió el 2026-12-06:
- **Paleta semáforo:** verdes para Muy alto (más intenso) y Alto; amarillo para Medio; rojos para Bajo y Muy bajo (más
  intenso); Medio alto entre el verde y el amarillo, y Medio bajo entre el amarillo y el rojo.
- **Alcance:** toda nota 1–100 se muestra en esos colores, salvo en ciertas secciones donde no hace falta.
- **Estrellas:** se mantienen como están (ámbar, sin color por valor).

## What Changes

- **Paleta nueva de los siete niveles** (`src/lib/ratings/score-levels.ts`): de verde intenso a rojo profundo. El tono
  del número pasa a ser por nivel (tinta en seis niveles, claro sobre el rojo profundo de Muy bajo), con contraste
  ≥ 4,5:1 comprobado por test. Desaparece el dorado de las notas: el ámbar queda solo para las estrellas.
- **Todo puntaje visible se colorea por su nivel**: una ficha compartida (`ScoreChip`) con `86` y `/100` sobre el color
  del nivel reemplaza el `86/100` neutro en el panel «Tu relación» del álbum y la canción, el botón de puntaje de las
  acciones rápidas, el diálogo del puntaje, la reseña propia, el feed (fila, fila fusionada y corrida plegada `★ 86/100`),
  el rastro de Inicio, la actividad de la comunidad, «Comentarios populares», las valoraciones destacadas, la página de
  relación y la página pública de una Lámina.
- **Excepciones sin color**: el texto corrido (avisos de guardado, tooltips, notificaciones), las etiquetas accesibles,
  los controles para elegir un puntaje y las medias de la comunidad (son medias de estrellas, no puntajes 1–100).
- **Imágenes, Láminas y tier lists** toman la paleta nueva sin otro código (derivan de `score-levels`); sube
  `SCORE_SCALE_VERSION` para que ninguna imagen cacheada quede con la paleta anterior.
- **Sin cambios** en las estrellas, en qué superficies muestran el puntaje (`rating-display`) ni en los rangos de los
  niveles.

## Capabilities

### New Capabilities
(ninguna)

### Modified Capabilities
- `rating-display`: el puntaje 1–100 se colorea por su nivel en toda superficie que lo muestra, con excepciones
  explícitas; la representación con estrellas no cambia.
- `score-levels`: paleta semáforo, tono del número por nivel, sin dorado; la escala se usa en toda la plataforma.
- `share-images`: la escala de la casa deja de tener un tramo dorado (toma los colores nuevos).

## Impact

- **Código**: `src/lib/ratings/score-levels.ts` (+ test), `src/lib/share/score-scale.ts` (`SCORE_SCALE_VERSION`),
  componente nuevo `src/components/ratings/ScoreChip.tsx`, `src/components/social/StarRatingValue.tsx` y las superficies
  listadas arriba (`album/AlbumRelationPanel`, `song/SongRelationPanel`, `catalog/AlbumQuickActions`,
  `album/RatingDetailDialog`, `album/ReviewArticle`, `feed/FeedActivityList`, `feed/CompactActivityRow`,
  `home/ActivityCard`, `home/PopularCommentsTabs`, `app/[locale]/users/[username]/cards/[id]/page.tsx`).
- **Datos / API**: sin cambios.
- **Docs**: `DESIGN.md` (paleta de niveles y The Rarity Rule), `docs/05-features/sharing.md` §5.3 (tabla de colores),
  `docs/05-features/ratings-and-reviews.md` (dónde se colorea el puntaje).
- **Páginas informativas**: ninguna afirma cómo se ve la nota; se revisa la Ayuda por si menciona colores.
- Sin dependencias nuevas.
