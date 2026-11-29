## Context

Fase 2 de tres del rediseño de `/activity` (dirección «B · Pulso» + tarjeta de reseña de «A · Tablón»; plan completo en
`openspec/changes/archive/2026-11-29-redesign-activity-phase1/design.md`). La Fase 1 dejó el marco de 88rem, la cabecera con invitación y
los chips fijos. Esta fase cambia cómo se dibujan las filas, solo en `/activity`.

`FeedActivityList` es compartida por `/activity` (`CommunityActivitySection`), `/me/feed` (`FeedList`), Inicio y otras superficies. Ya
tiene dos opt-in exclusivos de `/activity`: `dateSections` y `reviewCard`. Hoy:

- Corrida plegada (`GroupRow`): fila subordinada indentada a la columna del título (`pl-14 sm:pl-16`), verbo y, debajo, los títulos en
  `font-data text-xs` separados por comas, con la nota entre paréntesis.
- Reseña: celda de 44/48 px; `ReviewCard` con titular `text-base` y cuerpo `text-sm` plegado a 4 líneas.
- Comentarios y notas: `ProsePanel` en `font-body text-sm`.
- Metadato `text-xs` (12 px), avatar `size-5` (20 px), encabezado de bloque de fecha `text-[11px]`.

## Goals / Non-Goals

**Goals:** filas por peso, valoraciones agrupadas con carátula, lectura a 16 px y metadato a 13 px, todo solo en `/activity`.

**Non-Goals:** contexto e invitación dentro del feed (Fase 3), otras superficies, datos, reglas de agrupación.

## Decisions

### Un solo opt-in: `weighted`
`FeedActivityList` gana `weighted?: boolean` (por defecto `false`). `CommunityActivitySection` lo pasa en las tres pestañas, junto a
`dateSections` y `reviewCard`, que se mantienen como están para no tocar sus usos. Con `weighted`, cada pieza elige su variante; sin él,
el render es idéntico al actual (los tests de `/me/feed` e Inicio no cambian).
*Alternativa descartada:* un `variant="activity"`. `variant` ya distingue autor y celda («feed», «own», «self») y «Tú» usa «own»:
combinarlo con el peso multiplicaría las variantes.

### Estante de carátulas (`GroupRow`)
Con `weighted` y `groupedKind` distinto de `follow` / `follow-artist`, la corrida deja de ser subordinada: la fila ocupa todo el ancho
(sin `pl-14`), con la misma línea de metadato y, debajo, una rejilla `grid-cols-4` de hasta 4 elementos (`max-w-[26rem]` desde `sm`; a
390 px cada carátula mide unos 80 px). Cada elemento es un enlace con `CoverThumb` cuadrado (la carátula del objetivo si es un álbum; si
no, el disco de reserva), el título en una línea truncada (`font-display text-xs`, con `title` completo) y, si es valoración, la nota
compacta `★ 4,5` / `★ 86/100` (la misma función `ratingGroupValue`, con `aria-label` de `ratingLabel`). «y N más» queda como enlace bajo
el estante. Los elementos más allá del cuarto no se dibujan, igual que hoy. Las corridas de seguir quedan con el texto actual.
*Alternativa descartada:* carátulas sin título: el título es el enlace legible y lo que lee un lector de pantalla.

### Reseña con peso
Con `weighted`, la celda de una fila cuya entrada principal es una reseña (reseña sola, fusionada en `OpinionRow` o la reseña de un
`AlbumDayRow`) pasa a `size-12 sm:size-24`. `ReviewCard` recibe `weighted`: titular `text-xl` (20 px) y cuerpo `font-body text-base`
(16 px) con `line-clamp-4`. En el teléfono la celda se queda en 48 px para no comerse el ancho de la tarjeta.

### Lectura y metadato
`ProsePanel` gana `size?: "sm" | "base"` (por defecto `"sm"`); con `weighted` se pasa `"base"`. `MetaLine`, la cabecera de `AlbumDayRow`
y la de `GroupRow` usan `text-[13px]` con `weighted`. `AuthorAvatar` gana el tamaño `"md"` (22 px), que se usa con `weighted`. El
encabezado de bloque de fecha pasa a `text-xs` (12 px) con `weighted`.

## Risks / Trade-offs

- **Más alto en el teléfono:** el estante suma unos 130 px por corrida plegada, pero reemplaza 3–4 líneas de texto, y las reseñas no
  crecen en el teléfono porque la celda se queda en 48 px.
- **Prop drilling:** `weighted` baja a `GroupRow`, `OpinionRow`, `AlbumDayRow`, `ReviewCard`, `MetaLine` y `FeedCell`. Es explícito y se
  puede testear; un contexto de React escondería qué superficie lo activa.

## Migration Plan

Sin datos ni API; revertir es revertir el commit.

## Open Questions

_(ninguna)_
