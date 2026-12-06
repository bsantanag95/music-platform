## 1. Modos y preferencia

- [x] 1.1 `rating-view-mode.ts`: `RatingViewMode = "wall" | "list"`, `RATING_VIEW_MODES = ["wall", "list"]`, defecto `wall`; `parseRatingViewMode` traduce `graphic` → `wall` y `detailed`/`index` → `list` (otro valor → defecto)
- [x] 1.2 `use-rating-view-mode.ts`: al leer un valor viejo, reescribir la clave con el nuevo una vez, en el efecto de montaje (fallo al escribir ignorado)
- [x] 1.3 `use-rating-view-mode.test.ts` y test de `parseRatingViewMode`: defecto `wall`, migración de `graphic`, `detailed` e `index`, reescritura de la clave, valor inválido, almacenamiento que lanza
- [x] 1.4 `RatingsModeSwitcher.tsx`: dos opciones (Muro, Lista) con iconos de muro y de lista; nombre visible desde `md`, debajo `sr-only` + `title`; flechas igual que hoy; actualizar `RatingsModeSwitcher.test.tsx`

## 2. Piezas compartidas de la fila

- [x] 2.1 Extraer de `RatingTile` el hook `useInPlaceTuning(entry, onUpdate, onEdit)` (estado del selector, id, ref de la Ficha, cerrar devolviendo el foco, `onSaved`, «Más opciones»); `RatingTile` lo usa sin cambiar su comportamiento (sus tests siguen pasando)
- [x] 2.2 Extraer de `MyRatingRow` el hook `useStarsEdit(entry, onUpdate)` (guardar estrellas, conservar el puntaje coherente o quitarlo con aviso, error con reintento)
- [x] 2.3 Crear `ScoreBandRuler.tsx`: diez marcas de `bandScores(entry.stars)`; anteriores en el color del nivel atenuado, la del puntaje plena y más alta, siguientes en gris; sin puntaje todas en gris; `aria-hidden`; test

## 3. Modo Lista

- [x] 3.1 Crear `RatingsList.tsx`: `<ol>` con filas separadas por línea fina; fila en grilla con número (solo con `sort = best`, desde `sm`, `aria-hidden`), carátula 48/44 px enlazada sin parada de tabulación, título enlazado y detalle según `display` (con estrellas de solo lectura bajo `sm`), `StarRatingInput` desde `sm` con `useStarsEdit` (aviso de puntaje quitado `role="status"`, error `role="alert"`), Ficha (`RatingLevelBadge`) con `useInPlaceTuning` y `TuneScorePopover`, nombre del nivel y `ScoreBandRuler` desde `sm`; prioridad de carátula para `priorityIds`
- [x] 3.2 `RatingsRendererProps` recibe el orden vigente (o un `showRank`) para decidir el número de posición; `MyRatingsList` lo pasa
- [x] 3.3 `RatingsList.test.tsx`: fila con puntaje (número, Ficha en su color, nivel, marca resaltada), sin puntaje (Ficha punteada, sin nivel, regla en gris), afinar en el lugar (guarda, no reordena, foco a la Ficha), número solo con «Mejor nota», datos no repetidos según agrupación, cambiar estrellas (coherente, incoherente con aviso, fallo con reintento), etiqueta accesible de la Ficha

## 4. Orquestador, muro y ancho

- [x] 4.1 `MyRatingsList.tsx`: renderer `wall` → `RatingsWall`, `list` → `RatingsList`; quitar las ramas de Detallada e Índice
- [x] 4.2 Renombrar `RatingsGraphic.tsx` → `RatingsWall.tsx` y sumar `xl:grid-cols-6`
- [x] 4.3 `src/app/[locale]/me/ratings/page.tsx`: `max-w-4xl` → `max-w-6xl`
- [x] 4.4 Borrar `RatingsDetailed.tsx`, `RatingsIndex.tsx`, `MyRatingRow.tsx` (+ test) y `RatingScore.tsx` (+ test); comprobar con `rg` que nada más los importa
- [x] 4.5 Reescribir `MyRatingsList.test.tsx` y `MyRatingsList.placeholder.test.tsx` contra Muro y Lista (orden, edición sin reordenar, borrar, agrupar, datos no repetidos, preferencia migrada, conmutador de dos modos, ancho sin cambios entre modos)

## 5. Textos

- [x] 5.1 `messages/{es,en}/ratings.json`: `viewMode.wall` («Muro»/«Wall»), `viewMode.list` («Lista»/«List») y las claves de la fila; retirar las que queden sin uso (`viewMode.detailed`, `viewMode.index`, `viewMode.graphic`, `colTitle`…`colScore`, `untunedAction` y la ayuda del guion), comprobando con `rg`
- [x] 5.2 `pnpm run i18n:client-messages` y `src/i18n/client-messages.test.ts`
- [x] 5.3 Revisar la Ayuda (`messages/{es,en}/info.json`): si nombra los modos de Valoraciones, actualizarla en ambos idiomas con su fecha en `src/lib/info-pages.ts`

## 6. Documentación

- [x] 6.1 `docs/05-features/ratings-and-reviews.md`: modos Muro y Lista (fila, Ficha, mini regla, número de posición, migración de la preferencia, ancho); quitar Detallada, Índice, la tabla y el guion «Sin afinar»
- [x] 6.2 Tras archivar: actualizar el `## Purpose` de `openspec/specs/my-ratings-view-modes/spec.md` (hoy nombra Detallada, Índice y Gráfico)

## 7. Verificación

- [x] 7.1 `pnpm run typecheck`, `pnpm run lint` y los tests de `src/components/ratings`, `src/lib/ratings` e `src/i18n`
- [ ] 7.2 `pnpm run verify` sobre el árbol final (se detiene en R08, falso positivo: la clave de `localStorage` no cambia; typecheck, lint y los tests relacionados se corrieron a mano y pasan)
- [x] 7.3 Recorrido en el navegador con sesión (worktree con `next dev -p 3100`, BD de scratch, usuario de `scripts/seed-home.ts`): Muro y Lista a 1440, 1024 y 375 px; preferencia `index` guardada → Lista; afinar desde la Lista (foco, sin reordenar); cambiar estrellas en la fila; teclado; capturas. Restaurar en la BD de scratch los puntajes y estrellas cambiados
