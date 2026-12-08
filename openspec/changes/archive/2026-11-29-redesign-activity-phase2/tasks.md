## 1. Opt-in

- [x] 1.1 `FeedActivityList`: prop `weighted` (por defecto `false`), que baja a las filas que la usan
- [x] 1.2 `CommunityActivitySection` pasa `weighted` en las tres pestañas

## 2. Estante de carátulas

- [x] 2.1 `GroupRow` con `weighted` y corrida con objetivo de catálogo: fila a todo el ancho, metadato y rejilla de hasta 4 elementos (carátula o disco de reserva, título truncado y enlazado, nota compacta en valoraciones con su `aria-label`); «y N más» debajo
- [x] 2.2 Corridas de seguir con `weighted`: sin cambios (lista de texto)
- [x] 2.3 Tests: estante con 4 elementos y nota compacta (`★ 86/100` / `★ 4,5`), «y N más» con 6, disco de reserva sin carátula, seguir sin estante, y sin `weighted` la línea de texto de siempre

## 3. Reseña con peso

- [x] 3.1 Celda `size-12 sm:size-24` cuando la entrada principal es una reseña (sola, `OpinionRow`, `AlbumDayRow`) con `weighted`
- [x] 3.2 `ReviewCard` con `weighted`: titular `text-xl`, cuerpo `font-body text-base` con `line-clamp-4`
- [x] 3.3 Tests: celda grande y tipografía de la tarjeta con `weighted`; sin `weighted`, igual que hoy

## 4. Lectura y metadato

- [x] 4.1 `ProsePanel` con `size` (`"sm"` por defecto, `"base"` con `weighted`)
- [x] 4.2 Metadato `text-[13px]` (`MetaLine`, cabeceras de `AlbumDayRow` y `GroupRow`), `AuthorAvatar` tamaño `"md"` (22 px) y encabezado de bloque de fecha `text-xs`, solo con `weighted`
- [x] 4.3 Tests: tamaños con y sin `weighted`

## 5. Documentación y verificación

- [x] 5.1 `docs/05-features/activity-feed.md`: filas por peso en `/activity`
- [x] 5.2 `pnpm run verify` y `pnpm run build`
- [x] 5.3 Verificación en el navegador a 1440, 1024 y 390 px sin sesión: estante con carátulas, reseña con peso, comentarios a 16 px, sin desbordes; `/me/feed` sin cambios (por tests) (los datos locales solo tienen valoraciones: reseñas y comentarios, por tests)
