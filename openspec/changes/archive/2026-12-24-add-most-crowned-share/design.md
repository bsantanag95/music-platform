## Context

Compartir resuelve cada objeto en `loadShareTarget(kind, ref, locale)` (`src/services/share/targets/index.ts`) y la ruta
`/api/share/image/[kind]` dibuja la tarjeta. La tarjeta de una liga (`card.league`) ya es una tabla tipográfica: puesto, nombre, puntos. El
ranking sale de `loadMostCrowned(type, limit)` (`src/services/tournaments/crowned.ts`).

## Decisions

- **D1. Tipo `crowned`, ref = tipo de participante.** `artist`, `release-group` o `recording`; cualquier otra ref no tiene objetivo. Un tipo
  sin datos tampoco (no cae en otro tipo: el enlace diría una cosa y la imagen otra).
- **D2. Reusar la tarjeta de liga.** `card.league` con `rows` = 10 primeros (`rank`, nombre con su artista si lo tiene, `points` = veces
  campeón, `relegated: false`), `pointsLabel` = «títulos», `status` = «En 2 torneos o más», `division` = el tipo. Sin imágenes: no hay
  créditos que cuidar y el ranking se lee igual en los cuatro formatos.
- **D3. Metadatos.** Título «Los más coronados · Discos», descripción con el primero («OK Computer, 7 veces campeón») y el umbral. Enlace
  canónico a la página completa del tipo.
- **D4. Dónde.** `ShareAction kind="crowned" refId={type}` junto a «Ver todo» en el bloque y en la cabecera de la página completa.
- **D5. Migración.** `0127_share_crowned.sql` reemplaza `chk_share_event_target_kind` con la lista de `SHARE_TARGET_KINDS` más `crowned`,
  como hicieron `0116` y `0117`. Si al integrar ya existe otra `0127`, se renumera.

## Risks / Trade-offs

- Las cifras pueden ir atrasadas como en la página; la imagen se genera al pedirla, así que muestra lo mismo que la página en ese momento.
