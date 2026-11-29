## Why

La auditoría de `/activity` (2026-11-28, mockups en `mockups/activity-2026-11/`) encontró que todas las filas pesan igual: una valoración
suelta y una reseña de cuatro párrafos comparten carátula de 48 px, metadato de 12 px y título. Además, las valoraciones agrupadas («valoró
4 discos») se leen como una lista mono de 12 px, separada por comas, sin carátulas y con el hueco de la celda vacío. La Fase 1
(`redesign-activity-phase1`, archivada) resolvió el marco, la cabecera y los chips. Esta es la Fase 2 de tres de la dirección «B · Pulso»
con la tarjeta de reseña de «A · Tablón»: filas por peso.

## What Changes

- **Valoraciones agrupadas como estante:** en `/activity`, una corrida plegada con objetivos de catálogo (valoraciones, y en «Siguiendo»
  también escuchas, favoritos, colección y «En tu búsqueda») muestra hasta 4 elementos como carátula + título + nota compacta
  (`★ 4,5` / `★ 86/100`). Si hay más, agrega «y N más», con el mismo destino que hoy. Las corridas de «seguir» conservan la lista de texto.
- **Tarjeta de reseña de lectura (propuesta A):** la fila de una reseña lleva la carátula a 96 px desde `sm` y la tarjeta muestra el
  titular a 20 px y el extracto en serif de 16 px, todavía plegado a 4 líneas.
- **Comentarios y notas en serif de 16 px** en `/activity` (hoy 14 px).
- **Metadato legible:** en `/activity` la línea de autor, verbo y fecha pasa de 12 a 13 px, el avatar de 20 a 22 px y los encabezados de
  bloque de fecha de 11 a 12 px.
- Todo es opt-in en `FeedActivityList` (`weighted`): `/me/feed`, Inicio y el diario no cambian.

### Goals

- Que lo escrito se distinga de un vistazo de una valoración suelta.
- Que las valoraciones agrupadas se lean con sus carátulas, como el resto de la página.
- Ningún texto de lectura por debajo de 16 px ni metadato por debajo de 12 px en `/activity`.

### Non-Goals

- Contexto (tira «Con más conversación» en el feed del teléfono, invitación dentro del feed, riel con beneficios): **Fase 3**.
- `/me/feed`, Inicio, el diario y los perfiles, que comparten `FeedActivityList`.
- Datos, servicios y API: las entradas ya traen carátula, título, artista y valoración.
- Reglas de agrupación (`groupFeedRuns`): qué se pliega no cambia, solo cómo se dibuja.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `community-activity`: requisito nuevo «Corridas plegadas como estante de carátulas» y otro de lectura (prosa a 16 px y metadato a 13
  px); «Tarjeta de reseña» suma carátula grande, titular y cuerpo de lectura.

## Impact

`src/components/feed/FeedActivityList.tsx` (prop `weighted`, `GroupRow` en estante, celda grande para reseñas, metadato y avatar);
`src/components/feed/feed-row-parts.tsx` (`ProsePanel` con tamaño de lectura opcional); `src/components/activity/CommunityActivitySection.tsx`
(pasa `weighted`); tests de la lista y de la sección; `docs/05-features/activity-feed.md`. Mensajes: «y N más» ya existe (`groupMore`). Sin
API, esquema, dependencias ni cambios en las páginas informativas.
