## Why

La imagen de una tier list muestra solo carátulas: en X, Instagram o WhatsApp quien no reconoce un disco no tiene cómo
saber cuál es. Y en la página de la tier list el nombre solo aparece en el tooltip del navegador, que tarda y no dice el
artista.

## What Changes

- Opción «Títulos en la imagen» por tier list, guardada (nace apagada), junto a «Mostrar notas» en el editor.
- Encendida, la imagen para compartir y la vista previa del enlace llevan el título de cada disco o canción en una
  franja oscura sobre la parte de abajo de su carátula, sin achicar las carátulas. Si la ficha queda muy chica para
  leerse, la franja se omite. Una ficha sin carátula ya muestra su título y no lleva franja.
- Al pasar el cursor o enfocar con teclado un disco o canción de una tier list (página pública, editor y tier de la
  comunidad del artista), aparece de inmediato una etiqueta con el título y el artista, en lugar del tooltip del
  navegador.

## Capabilities

### Modified Capabilities
- `tier-laminas`: opción de títulos en la imagen y etiqueta al pasar el cursor.

## Impact

- Migración `0124_lamina_show_titles.sql` (`user_list.lamina_show_titles`, `BOOLEAN NOT NULL DEFAULT false`), `schema.ts`,
  `docs/03-data/sql-model.md`.
- `UpdateTierListRequestSchema`/`TierListDetailSchema` (`showTitles`), `services/laminas/tiers.ts`, el editor, la vista
  pública, el tier de la comunidad, el objetivo y el marco de la imagen (`targets/tier.ts`, `frame/TierFrame.tsx`).
- Docs: `docs/05-features/sharing.md`, `docs/04-api/contracts.md`.
