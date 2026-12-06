## Context

Hay dos escalas del puntaje 1–100:

- **Niveles** (`src/lib/ratings/score-levels.ts`, Fase 1): siete niveles con nombre (Muy alto 91–100 … Muy bajo
  1–20), paleta «contraste» con el número en tinta y contraste ≥ 4,5:1 comprobado por test. Hoy solo la usa
  `/me/ratings` (spec `score-levels`, «Dónde se usa la escala de niveles»).
- **Escala de la casa** (`src/lib/share/score-scale.ts`, spec `share-images`): seis tramos (1–40 en uno) con los
  tonos de la marca (ámbar, marrón cálido, neutro, petróleo, petróleo oscuro, rojo apagado). La usan
  `scaleScore`/`bandForStars`/`bandForDetailed`/`SCORE_BANDS` en los marcos de imagen
  (`src/services/share/frame/{Lamina,Top,Discography,Tier}Frame.tsx`), `ScoreBadge`, `DiscographyCurve`, la página
  de un artista en el perfil (`users/[username]/artist/[id]`) y la tier list.

La tier list (`src/lib/laminas/tiers.ts`, migración `0086`) tiene seis niveles: `user_list.tier_labels` con seis
etiquetas (`fn_tier_labels_valid`: `cardinality = 6`), `user_list_item.tier` `0…5` (`CHECK`), `NULL` = bandeja. El
color de cada nivel es el del tramo con el mismo índice (`tierBand`), y el prellenado ubica cada disco en el índice
de su tramo (`tierForScore`). La API (`src/lib/api/schemas/laminas.ts`) exige `length(6)` en etiquetas y niveles.

La versión de la URL de una imagen (`shareTargetVersion`, `src/services/share/targets/index.ts`) es un hash de los
datos del objetivo. Las imágenes de catálogo con versión vigente se sirven `immutable` por un año; la de un álbum
pinta la media de la comunidad con el color de su tramo.

## Goals / Non-Goals

**Goals:**
- Una nota, un tramo y un color en la biblioteca, las Láminas y las imágenes.
- Tier lists de siete niveles sin mover lo que la persona ya ubicó.
- Que ninguna imagen ya cacheada siga mostrando la paleta vieja.

**Non-Goals:**
- Nombres de nivel fuera de `/me/ratings`; recolocar ítems de tier lists existentes; cantidad de niveles variable;
  cambios en la paleta de la Fase 1; colorear la nota en superficies que hoy no la colorean.

## Decisions

### D1. `score-scale.ts` se deriva de `score-levels.ts`
`SCORE_BANDS` pasa a construirse desde `SCORE_LEVELS` (mismo orden, de 91–100 a 1–20): `min`, `max`,
`background` y `foreground` salen del nivel. La interfaz pública (`ScoreBand`, `SCORE_BANDS`, `bandForDetailed`,
`bandForStars`, `scaleScore`, `bandRangeLabel`) no cambia, así que los marcos, `ScoreBadge`, la curva y la página
del artista cambian de color sin tocarse. `ScoreBand` no lleva el nombre del nivel (los nombres viven en
`messages/*/ratings.json` y no salen de la biblioteca). El campo `stars` de `ScoreBand` se quita si nada fuera de
los tests lo lee (hoy ninguna superficie lo usa); si algo lo usa, se deriva (`5★`, `4.5★`, `4★`, `3.5★`,
`2.5–3★`, `1.5–2★`, `0.5–1★`).

El test de `score-scale` pasa a comprobar siete tramos, la cobertura 1–100, el contraste y que «solo 91–100 es
dorado» se cumpla con el dorado del nivel Muy alto (`#f2c14e`), no con el ámbar de la marca (`#e8b84b`).
- *Alternativa*: conservar dos módulos con valores sincronizados por test. Se descarta: «una sola escala» fue la
  decisión y duplicar valores invita a que diverjan.

### D2. Leyenda con rangos, siete entradas
La leyenda de las imágenes (`LaminaFrame`, que recorre `SCORE_BANDS`) muestra siete rangos con su color. Nunca el
nombre del nivel: una imagen pública no califica en nombre de la persona (`sharing.md` §5.3, principio 5.2). Se
revisa que siete entradas quepan en los formatos `post`, `story` y `link` (hoy seis); si no caben en una fila, la
leyenda pasa a dos filas en `link`.

### D3. Tier list: S…F, F nuevo y vacío
`TIER_COUNT = 7`, `DEFAULT_TIER_LABELS = ["S","A","B","C","D","E","F"]`. El nivel `i` toma el color del tramo `i`:
E pasa de 1–40 a 21–40 (naranja de Bajo) y F es 1–20 (rojo de Muy bajo). El prellenado (`tierForScore`) reparte
en siete niveles: una nota de 15 o una valoración de 1★ cae en F.

**Tier lists existentes:** suman F vacío al final con la etiqueta «F»; ningún ítem cambia de nivel. Lo que estaba
en E (1–40) queda en E (ahora 21–40): la ubicación de una tier list es decisión de la persona y una foto (no se
mueve con las notas, `tier-laminas`), así que reinterpretarla por nota inventaría una decisión que no tomó.
- *Alternativa descartada*: mover a F los ítems de E con nota 1–20. Cambia listas publicadas sin que la persona lo
  pida y deja inconsistentes los ítems de E sin nota o puestos a mano.

### D4. Migración `0107_tier_list_seven_levels.sql`
En una transacción (el runner ya aplica cada archivo así):
1. `ALTER TABLE user_list DROP CONSTRAINT chk_user_list_tier_labels`.
2. `CREATE OR REPLACE FUNCTION fn_tier_labels_valid` con `cardinality(labels) = 7` (resto igual).
3. `UPDATE user_list SET tier_labels = tier_labels || ARRAY['F'] WHERE tier_labels IS NOT NULL AND
   cardinality(tier_labels) = 6`.
4. Volver a crear `chk_user_list_tier_labels`.
5. `chk_user_list_item_tier`: `DROP` y recrear con `tier BETWEEN 0 AND 6`.

`updated_at` de `user_list` lo mantiene el trigger: la tier list aparece como modificada, lo cual es cierto (tiene
un nivel más). Espejo en `src/db/schema.ts` (comentario y `CHECK` del ítem) y `docs/03-data/sql-model.md`.

### D5. API: siete etiquetas y siete niveles, sin modo de compatibilidad
`TierLabelsSchema`/`tiers` pasan a `length(7)` en la respuesta y en `PATCH` (etiquetas) y `PUT …/tiers` (disposición).
El servicio valida con `TIER_COUNT` y su mensaje dice «siete niveles». Un cliente viejo que mande seis niveles
recibe `400 VALIDATION_ERROR`; el editor lo muestra con su aviso de error y recargar lo resuelve.
- *Alternativa descartada*: aceptar seis y completar F vacío. `PUT …/tiers` reemplaza la disposición completa: una
  pestaña vieja borraría lo que otra ya puso en F. Mejor fallar que perder datos.

### D6. Versión de la escala en la URL de las imágenes
`shareTargetVersion` incluye una constante `SCORE_SCALE_VERSION` (exportada por `score-scale.ts`, se sube cuando
cambian tramos o colores) además de los datos del objetivo. Así toda imagen de catálogo cacheada como `immutable`
con la paleta vieja deja de coincidir y se pide de nuevo con una URL nueva. Las imágenes de una persona ya llevan
caché corta.
- *Alternativa*: no versionar y aceptar colores viejos hasta que cambien los datos. Se descarta: una imagen de
  álbum podría mostrar la paleta anterior durante un año.

### D7. Editor, vista y formulario de la tier list
El editor (`TierListEditor`) y la vista (`TierListView`) ya iteran `TIER_COUNT`; se revisa que siete filas se lean
bien a 375 px y que «Mover a…» ofrezca F. El formulario «Arma la tuya» compara etiquetas con
`DEFAULT_TIER_LABELS` para ofrecer copiarlas: con siete funciona igual. La imagen (`TierFrame`) ya ajusta el tamaño
de las fichas a la cantidad de filas (`tierTileSize`); se comprueba con siete en `post`, `story` y `link`.

## Risks / Trade-offs

- [Las imágenes cambian de color de un día para otro] → Es el objetivo («una sola escala»); D6 evita mezclas en
  caché. El dorado de 91–100 sigue siendo el único dorado.
- [Tier lists con E lleno de notas 1–20 quedan «en el nivel equivocado» con la escala nueva] → Es una foto
  decidida por la persona; puede mover los discos a F. La página no muestra rangos en las etiquetas, así que nada
  afirma algo falso.
- [Una pestaña abierta con el editor viejo no puede guardar] → `400` con aviso; recargar lo resuelve; sin pérdida.
- [Siete filas achican las fichas de la imagen] → `tierTileSize` ya lo resuelve; se verifica a ojo en los tres
  formatos.
- [Contraste del texto de las etiquetas sobre los colores nuevos] → todos los fondos tienen ≥ 4,5:1 con la tinta,
  que es el tono del número y de la etiqueta.

## Migration Plan

1. Aplicar `0107` (`pnpm run db:migrate`) antes de desplegar el código: el código viejo no lee etiquetas de siete
   (su esquema exige seis) — el despliegue debe ir con la migración, como el resto de los cambios de esquema.
2. Reversión: revertir el código y una migración inversa a mano (`tier_labels[1:6]`, mover F a E, `CHECK` 0–5)
   solo si hiciera falta; no se incluye por defecto.

## Open Questions

- Ninguna bloqueante. Decidido por la persona el 2026-12-05: agregar F sin mover lo ubicado, paleta «contraste»,
  leyendas con rangos.
