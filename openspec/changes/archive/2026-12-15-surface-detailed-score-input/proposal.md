## Why

El puntaje 1–100 está escondido: en el panel del álbum y de la canción y en el menú «…» de un disco es un botón
«+» sin texto que abre un diálogo (estrellas → «+» → deslizador → Guardar). Mucha gente no descubre que puede
puntuar de 1 a 100.

## What Changes

- Una casilla «/100» siempre visible junto a las estrellas: se escribe la cifra y se guarda con Enter o al salir;
  las estrellas se derivan.
- Con estrellas y sin puntaje, debajo aparecen las cifras de su banda: un clic y queda.
- El botón «+» y el paso por el diálogo desaparecen de los tres lugares. «Destacar» pasa al panel; en el menú «…»
  queda «Opciones de la nota» (abre el diálogo existente).
- Sin cambios de API ni de base de datos. Quedan fuera: tracklist, reseña, láminas y «Añadir» del encabezado.

## Capabilities

### Modified Capabilities

- `album-personal-panel`: el puntaje se escribe o se elige en el panel.
- `song-personal-panel`: igual en la canción.
- `discography-quick-actions`: el menú «…» ofrece la casilla y la tira.

## Impact

`src/components/ratings/ScoreField.tsx` (nuevo), `AlbumRelationPanel`, `SongRelationPanel`, `AlbumQuickActions`,
mensajes `catalog` e `info` (es/en).
