## Why

Las Fases 1 a 3 (`redesign-ratings-score-phase1` a `-phase3`, en `main` desde el 2026-12-05) dieron a `/me/ratings` una
escala de siete niveles del puntaje 1–100 (`src/lib/ratings/score-levels.ts`, paleta «contraste»). Pero las imágenes
para compartir y las Láminas siguen con la **escala de la casa** de seis tramos (`src/lib/share/score-scale.ts`), con
otros colores y con 1–40 en un solo tramo. Una misma nota de 35 se ve naranja de Bajo en la biblioteca y rojo apagado
de «1–40» en la lámina que la persona comparte, y la tier list tiene seis niveles cuando la escala tiene siete.

La persona decidió en el plan (2026-12-04) que las imágenes y las tier lists se unifiquen con los mismos siete
tramos, y al planificar esta fase (2026-12-05): tier lists con siete niveles (se agrega F al final sin mover lo ya
ubicado), paleta «contraste» en las imágenes y leyendas que siguen mostrando rangos numéricos, no nombres de nivel.

Este cambio es la **Fase 4 de 4** del rediseño (plan en `design.md` del cambio archivado
`2026-12-05-redesign-ratings-score-phase1`).

## What Changes

- **Una sola escala.** `score-scale.ts` deja de tener sus propios tramos y colores: los deriva de `score-levels.ts`.
  Pasa de seis tramos a siete (1–40 se parte en 21–40 y 1–20) y de los tonos de la casa a la paleta «contraste».
  Todo lo que hoy usa la escala de la casa cambia de color sin otro código: imágenes de valoración, de discografía,
  de Top N, de lámina de álbum, de año y de tier list; la insignia de nota (`ScoreBadge`), la curva de la
  discografía y las barras de la página de un artista en el perfil.
- **Leyendas con rangos.** Las leyendas de las imágenes muestran siete rangos (`91–100` … `1–20`), nunca nombres
  de nivel: los nombres («Alto», «Muy bajo») siguen siendo solo de la biblioteca propia.
- **Tier lists de siete niveles.** S, A, B, C, D, E y **F**: E pasa a ser 21–40 y F, nuevo, 1–20. Migración
  `0107`: las tier lists guardadas suman un nivel F vacío con la etiqueta «F»; ningún disco cambia de nivel. El
  prellenado desde las valoraciones reparte en siete niveles. API: las etiquetas y los niveles pasan de 6 a 7
  (**BREAKING** para un cliente con la versión anterior: guardar con seis niveles responde `400`).
- **Sin cambios** en la página `/me/ratings`, en las superficies que no colorean la nota (álbum, canción, feed,
  perfil) ni en las reglas de valoración.

## Goals / Non-Goals

**Goals:**
- Que una nota tenga el mismo color y el mismo tramo en la biblioteca, en la lámina y en la imagen compartida.
- Que la tier list use los mismos siete tramos sin mover ni reinterpretar lo que la persona ya ubicó.
- Un solo módulo con rangos, colores y contraste comprobado; la escala de la casa es una vista de él.

**Non-Goals:**
- Nombres de nivel en imágenes o páginas públicas (la leyenda sigue con rangos, `sharing.md` §5.3).
- Recolocar discos de tier lists existentes según su nota, o cambiar la cantidad de niveles a elección.
- Colorear la nota en superficies que hoy no la colorean.
- Cambiar la paleta de la Fase 1 (el dorado de Muy alto, `#f2c14e`, reemplaza al ámbar de la marca en el tramo
  91–100 de las imágenes).

## Capabilities

### New Capabilities
(ninguna)

### Modified Capabilities
- `share-images`: la escala de la casa pasa a siete tramos con la paleta de `score-levels` y entra en la versión
  de la URL de las imágenes; la imagen de una tier
  list muestra siete niveles.
- `tier-laminas`: siete niveles (S a F) en el modelo, la API, el prellenado, el editor y la página pública;
  migración de las tier lists guardadas.
- `score-levels`: la escala de niveles también da color a la escala de la casa (imágenes y Láminas); los nombres
  de nivel siguen siendo solo de `/me/ratings`.

## Impact

- **Código**: `src/lib/share/score-scale.ts` (derivado de `score-levels`), `src/lib/laminas/tiers.ts`
  (`TIER_COUNT = 7`, etiquetas S–F), `src/services/laminas/tiers.ts`, `src/lib/api/schemas/laminas.ts`,
  `src/components/laminas/*` (editor y vista de tier list, `ScoreBadge`, curva), marcos de imagen en
  `src/services/share/frame/*` (leyenda de siete rangos, siete filas en la tier list) y `shareTargetVersion`
  (`src/services/share/targets/index.ts`: la versión de la escala entra en la URL, para que ninguna imagen de
  catálogo cacheada como inmutable siga con la paleta vieja).
- **Datos**: migración `drizzle/0107_tier_list_seven_levels.sql` (función `fn_tier_labels_valid` a siete
  etiquetas, `CHECK` de `user_list_item.tier` a 0–6, etiqueta «F» agregada a las tier lists existentes) y espejo en
  `src/db/schema.ts`; `docs/03-data/sql-model.md`.
- **API**: `docs/04-api/contracts.md` (tier list: siete etiquetas y siete niveles).
- **Docs**: `docs/05-features/sharing.md` (§4.3, §5.3), `docs/01-domain/business-rules.md`,
  `docs/01-domain/domain-model.md`, `DESIGN.md` (la escala de la casa es la paleta de niveles).
- **Páginas informativas**: revisar la Ayuda por menciones de los niveles de la tier list (`messages/{es,en}/info.json`).
- Sin dependencias nuevas.
