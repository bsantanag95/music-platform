## Why

«Los más coronados» (`add-most-crowned-ranking`) es el dato más compartible de los torneos, pero no tiene Compartir: para llevarlo a otra
red hay que hacer una captura.

## What Changes

- **Compartir** en el bloque «Los más coronados» de Cuadros y en su página completa: enlace e imagen del ranking del tipo elegido
  (Artistas, Discos o Canciones), con la hoja de siempre (formatos Enlace, Historia, Publicación y Cuadrado).
- **Imagen tipográfica, como la de una liga:** «Los más coronados · Discos», los 10 primeros con puesto, nombre (y artista) y veces
  campeón. Sin fotos ni carátulas (sin créditos que mostrar) y sin nombres de quienes jugaron.
- **Nuevo tipo de objeto `crowned`** con referencia = el tipo de participante; el enlace lleva a `/tournaments/brackets/crowned?type=…`. Sin
  nadie que pase el umbral, la imagen genérica, como cualquier objetivo sin datos.
- **Migración nueva** que suma `crowned` al `CHECK` de `share_event.target_kind` (las listas de `src/lib/share/kinds.ts` lo exigen).

## Capabilities

### New Capabilities

### Modified Capabilities

- `share-images`: imagen y metadatos de «Los más coronados».

## Impact

- `src/lib/share/kinds.ts`, migración `0127_share_crowned.sql` (+ `docs/03-data/sql-model.md`), `src/services/share/targets/crowned.ts` e
  `index.ts`, textos `share.image.crowned.*` en `messages/{es,en}/share.json`, `ShareAction` en `MostCrowned.tsx` y en la página completa.
- Tests del objetivo; `docs/05-features/sharing.md` y `tournaments.md`. Sin cambios en páginas legales: compartir ya está descrito y no
  agrega datos personales.
