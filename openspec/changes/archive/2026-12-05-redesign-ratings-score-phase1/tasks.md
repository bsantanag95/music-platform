## 1. Escala de niveles

- [x] 1.1 Crear `src/lib/ratings/score-levels.ts` con `SCORE_LEVELS` (siete niveles: id, min, max, background, foreground con la paleta «contraste»), `levelForScore(score)` y `levelForRating({ stars, detailedScore })` (sin puntaje usa `scoreRange` de `src/lib/rating-range.ts`); lanzar `RangeError` fuera de 1–100
- [x] 1.2 Test `score-levels.test.ts`: cobertura 1–100 sin huecos ni solapes, extremos de cada nivel, cada banda de estrellas (½ a 5) en un único nivel, nivel por estrellas sin puntaje, contraste número/fondo ≥ 4,5:1 en los siete niveles, siete fondos distintos
- [x] 1.3 Test de propiedades (`score-levels.property.test.ts`, `fast-check`): para todo puntaje 1–100, `levelForScore(score)` es igual al nivel de las estrellas derivadas (`starsFromScore`)
- [x] 1.4 Agregar los nombres de nivel en `messages/es/ratings.json` y `messages/en/ratings.json` (`levels.veryHigh` … `levels.veryLow`: Muy alto/Very high, Alto/High, Medio alto/Upper-mid, Medio/Mid, Medio bajo/Lower-mid, Bajo/Low, Muy bajo/Very low)

## 2. Ficha del puntaje

- [x] 2.1 Crear `src/components/ratings/RatingLevelBadge.tsx`: `<button>` con puntaje (cuadro de 52 px, 44 px bajo `sm`, fondo y tono del nivel, número en `font-display` 700 y `/100`) o sin puntaje (fondo de tinta translúcido, borde punteado del color del nivel de sus estrellas, «afinar» y la banda); nombre accesible "Editar la nota de {título}: {puntaje}, {nivel}" o "Afinar {título} entre {min} y {max}"; mínimo 44 px de alto con puntero grueso
- [x] 2.2 Tests de `RatingLevelBadge`: color del nivel según el puntaje, marca punteada con la banda sin puntaje, nombres accesibles, ninguna cifra 1–100 derivada sin puntaje

## 3. Afinar en el lugar

- [x] 3.1 Crear `src/components/ratings/TuneScorePopover.tsx`: `role="dialog"` no modal etiquetado por «Tus estrellas dejan el puntaje entre {min} y {max}», diez botones de la banda (dos filas de cinco, 44 px con puntero grueso), enlace «Más opciones»; Escape y clic fuera lo cierran y devuelven el foco a la Ficha
- [x] 3.2 Guardar con `saveRating(type, id, { stars, detailedScore })`; al éxito llamar a `onUpdate` con la entrada actualizada (sin reordenar) y devolver el foco a la Ficha; al fallo mostrar «No pudimos guardar el puntaje» con `role="alert"` y dejar la entrada como estaba
- [x] 3.3 Tests de `TuneScorePopover`: ofrece las cifras de la banda correcta, guarda y actualiza, error accesible sin cambiar la entrada, Escape devuelve el foco, «Más opciones» abre el diálogo

## 4. Muro

- [x] 4.1 Rehacer `RatingTile.tsx`: la Ficha como botón hermano del enlace de la carátula, en la esquina inferior izquierda; la marca de tipo sigue arriba a la derecha; leyenda con título, detalle, estrellas y nombre del nivel (solo con puntaje); quitar el `RatingScore` de la leyenda; etiqueta del enlace con el nombre del nivel
- [x] 4.2 `RatingsGraphic.tsx`: grilla `grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5` con más separación; conservar la carga prioritaria de las seis primeras
- [x] 4.3 `MyRatingsList.tsx`: pasar a la pared lo necesario para afinar en el lugar (`onUpdate`, apertura del diálogo desde «Más opciones")
- [x] 4.4 Actualizar `RatingTile.test.tsx` y `MyRatingsList.test.tsx` a los escenarios del spec (Ficha con nivel, marca punteada, teclado con dos paradas, etiqueta accesible con el nivel, afinar en el lugar desde la lista)
- [x] 4.5 Correr `pnpm run i18n:client-messages` y confirmar que `src/i18n/client-messages.test.ts` pasa

## 5. Documentación

- [x] 5.1 `docs/05-features/ratings-and-reviews.md`: reemplazar la viñeta «Sin color» por la excepción de «Mis valoraciones» y actualizar «Pared con la nota visible» (Ficha, niveles, afinar en el lugar, grilla de cinco columnas)
- [x] 5.2 `DESIGN.md`: documentar la paleta de niveles («contraste»), dónde se usa y su relación con The Rarity Rule (solo Muy alto es dorado)

## 6. Verificación

- [x] 6.1 `pnpm run typecheck`, `pnpm run lint` y los tests de `src/components/ratings` y `src/lib/ratings`
- [x] 6.2 `pnpm run verify` sobre el árbol final
- [x] 6.3 Recorrido en el navegador con sesión (worktree con `next dev -p 3100`): muro a 1440, 1024 y 390 px, afinar en el lugar, editar desde la Ficha, teclado y foco; capturas para el resumen
