## Why

«Los más coronados» mezcla todos los géneros: un disco de jazz que gana sus torneos queda debajo de los clásicos del rock. Filtrar por
género da rankings propios («los discos de metal más coronados») y más cosas para compartir.

## What Changes

- **Filtro de género en la página completa** `/tournaments/brackets/crowned?type=…&genre=…`: «Todos» y las familias de género que tienen a
  alguien en el ranking de ese tipo, con los mismos nombres y la misma fila de opciones que la lista de Torneos.
- **El género sale del participante** (decisión del 2026-12-24): entra si una de sus 3 primeras etiquetas de estilo es de la familia, igual
  que en la lista de Torneos (de un artista, sus géneros; de un disco, los efectivos; de una canción, los de su artista principal). Cuentan
  todos sus torneos, con el mismo umbral y el mismo orden.
- **Compartir el ranking filtrado**: la referencia pasa a `<tipo>` o `<tipo>.<familia>`; título «Los más coronados · Discos · Metal».
- El bloque de Cuadros no cambia: sigue con tipos y «Ver todo».
- **No entra:** el año (decisión del 2026-12-24: con pocos torneos los rankings por año quedarían casi vacíos).

## Capabilities

### New Capabilities

### Modified Capabilities

- `play-hub`: la página completa de «Los más coronados» filtra por género.
- `share-images`: la imagen de los más coronados admite el género.

## Impact

- `src/services/genres/` (familias de participantes, extraídas de `listing.ts` para compartirlas), `src/services/tournaments/crowned.ts`,
  `src/services/share/targets/crowned.ts`, `src/components/play/MostCrowned.tsx`, la página completa, textos es/en.
- Sin migración: `share_event.target_ref` ya admite la referencia nueva. Docs: `tournaments.md`, `sharing.md`, `04-api/contracts.md`, Ayuda.
