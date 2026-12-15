## Why

El puntaje 1–100 ya se escribe en el panel del álbum (`surface-detailed-score-input`), pero la valoración en línea de una
pista solo ofrece estrellas: para poner un puntaje a una canción hay que ir a la ficha de la canción. La lista de canciones
del álbum debe permitir el mismo gesto.

## What Changes

- El panel «Valorar» de cada pista (bajo la fila) suma la casilla «/100» junto a las estrellas y, mientras la pista no
  tenga puntaje, las cifras de la banda de sus estrellas para elegir con un clic.
- Escribir un puntaje guarda solo el puntaje: el servidor deriva las estrellas, igual que en el álbum.
- La fila refleja de inmediato las estrellas derivadas; si falla el guardado se restaura lo anterior.

## Capabilities

### Modified Capabilities
- `catalog-album`: la valoración de pista en línea admite el puntaje 1–100.

## Impact

- `TrackList.tsx` (reutiliza `ScoreInput` y `ScoreStrip`). Sin cambios de API, datos ni migración; sin cookies nuevas.
