## 1. Paleta semáforo

- [x] 1.1 `src/lib/ratings/score-levels.ts`: los siete fondos de `design.md` D1 y el tono del número por nivel (tinta en seis, papel `#f2ede4` en Muy bajo); actualizar el comentario de cabecera (paleta semáforo, uso en toda la plataforma, sin dorado)
- [x] 1.2 `score-levels.test.ts`: número ≥ 4,5:1 y fondo ≥ 3:1 contra `--color-ink` en cada nivel; siete fondos distintos; tono (hue) monótono de Muy alto a Muy bajo; ninguno a menos de 10° del ámbar de las estrellas; quitar la regla «solo Muy alto dorado»
- [x] 1.3 `src/lib/share/score-scale.ts`: `SCORE_SCALE_VERSION = 3`; `score-scale.test.ts`: cambiar «solo 91–100 es dorado» por «ningún tramo es dorado ni igual al ámbar» y mantener «mismo color que la biblioteca»
- [x] 1.4 Revisar los tests que fijan colores (`RatingLevelBadge`, `RatingsScale`, `RatingsList`, `TuneScorePopover`, `TierFrame`, `render.test`) y las etiquetas de nivel de la tier list (editor, vista e imagen) con el número claro sobre el rojo profundo de F

## 2. Ficha del puntaje

- [x] 2.1 `src/components/ratings/ScoreChip.tsx`: ficha con fondo y tono del nivel, `86` y `/100` dentro, tamaños `sm`, `md` y `lg`, opción `announce` para la forma compacta, `aria-hidden`, `data-level`; test (color por nivel, Muy bajo en claro, `/100` presente)
- [x] 2.2 `src/components/social/StarRatingValue.tsx`: con `showScore` y puntaje, estrellas + `ScoreChip` en lugar del número neutro; sin puntaje, igual que hoy; actualizar el comentario de cabecera; tests

## 3. Superficies

- [x] 3.1 Panel «Tu relación» (`AlbumRelationPanel`, `SongRelationPanel`) y acciones rápidas (`AlbumQuickActions`): el botón de puntaje muestra el `ScoreChip`; sin puntaje, el `+` de hoy; foco y etiqueta accesible sin cambios; tests
- [x] 3.2 `RatingDetailDialog`: el valor elegido en `ScoreChip md`, que cambia de color al mover el deslizador; deslizador y botones sin color; test
- [x] 3.3 `ReviewArticle` (puntaje del autor) y página pública de una Lámina (`app/[locale]/users/[username]/cards/[id]/page.tsx`, ranking con notas): `ScoreChip`
- [x] 3.4 Forma compacta `★ 86/100` (`FeedActivityList`, `CompactActivityRow`, `home/ActivityCard`, `home/PopularCommentsTabs`): estrella ámbar + `ScoreChip sm`; sin puntaje, `★ 4,5`; tests de feed y de Inicio
- [x] 3.5 Superficies vía `StarRatingValue` (fila del feed, rastro de Inicio, `LastTouchCard`, `HeroSampleEntry`, `HowItWorks`, `RatingHighlights`, `RelationRoute`): revisar a ojo que la ficha encaje en cada una
- [x] 3.6 Excepciones: confirmar que siguen sin color el aviso de `RatePanel`, el tooltip de la columna «Tú» de la discografía, las etiquetas accesibles y las medias de la comunidad (sin cambios de código)
- [x] 3.7 `pnpm run i18n:client-messages` si algún componente cliente cambia sus claves; quitar claves que queden sin uso (`detailScale`, `valueScale` si el chip las reemplaza)

## 4. Documentación

- [x] 4.1 `DESIGN.md`: sección de niveles con la paleta semáforo, tono del número por nivel, dónde se colorea; The Rarity Rule ya no aplica a las notas (el ámbar es de las estrellas)
- [x] 4.2 `docs/05-features/sharing.md` §5.3: tabla con los colores nuevos y sin «único tramo dorado»
- [x] 4.3 `docs/05-features/ratings-and-reviews.md`: el puntaje se colorea por nivel en toda la plataforma, con la ficha compartida y las excepciones
- [x] 4.4 Revisar la Ayuda (`messages/{es,en}/info.json`) por menciones del color de la nota; si las hay, ambos idiomas y fecha en `src/lib/info-pages.ts`
- [ ] 4.5 Tras archivar: actualizar el `## Purpose` de `openspec/specs/rating-display/spec.md` («sin color por valor») y de `openspec/specs/score-levels/spec.md` (paleta semáforo, uso en toda la plataforma)

## 5. Verificación

- [x] 5.1 `pnpm run typecheck`, `pnpm run lint` y los tests de `src/lib/ratings`, `src/lib/share`, `src/components/{ratings,social,feed,home,album,song,catalog,profiles,laminas}`, `src/services/share`
- [x] 5.2 `pnpm run verify` sobre el árbol final
- [x] 5.3 Recorrido en el navegador (worktree con `next dev -p 3100`, BD de scratch, usuario de `scripts/seed-home.ts`): panel del álbum con puntajes en varios niveles (incluido uno de Muy bajo), diálogo del puntaje moviendo el deslizador, feed, Inicio, `/me/ratings` y una imagen de tier list; a 1440 y 375 px; restaurar los datos tocados en la BD de scratch
