## Context

`/me/ratings` tiene hoy tres modos (`src/components/ratings/rating-view-mode.ts`: `detailed`, `index`, `graphic`,
por defecto `graphic`), elegidos con `RatingsModeSwitcher` y guardados en `localStorage`
(`music-platform:rating-view-mode`) por `useRatingViewMode`, que devuelve `ready` para no pintar el defecto antes de
leer la preferencia. `MyRatingsList` elige el renderer (`RatingsDetailed`, `RatingsIndex` o `RatingsGraphic`), todos
con la misma interfaz `RatingsRendererProps` (`entries`, `actions`, `display`, `priorityIds`).

- **Detallada** (`RatingsDetailed` → `MyRatingRow`): carátula, título, año, artista y tipo, estrellas editables
  (`StarRatingInput`, con aviso si se quita un puntaje incoherente y aviso de error) y `RatingScore` (`86/100` gris,
  o `—` que abre el diálogo).
- **Índice** (`RatingsIndex`): una `<table>` sin carátulas con título, tipo, año, estrellas y `RatingScore`.
- **Gráfico** (`RatingsGraphic` → `RatingTile`): el muro con la Ficha (`RatingLevelBadge`) y el afinado en el lugar
  (`TuneScorePopover`, que se acota a los bordes del `ul`/`ol` que lo contiene).

La Fase 2 dejó el conmutador al final de la barra única, solo con iconos, porque con tres nombres no cabía en la fila
de 864 px. La página mide `max-w-4xl` en `src/app/[locale]/me/ratings/page.tsx`. El mockup D (vista «Lista»,
`shots/d-lista-1440.webp`) usa ~1120 px de contenido.

## Goals / Non-Goals

**Goals:**
- Dos modos, Muro y Lista, con la misma Ficha y el mismo afinado en el lugar en los dos.
- Una fila de Lista que conserve lo que valía de Detallada (carátula, edición de estrellas en la fila, avisos) y de
  Índice (escaneo rápido, columnas alineadas), con el puntaje en su color y su posición dentro de la banda.
- Migrar la preferencia guardada sin que nadie vea un salto ni pierda su elección.
- Un ancho que use la pantalla como el mockup sin cambiar al pasar de un modo a otro.

**Non-Goals:**
- Láminas y tier lists a siete tramos (Fase 4).
- Cambios de API, de datos, de orden o de filtros.
- Rehacer «Tu escala» con la mini regla de la fila (pregunta abierta de la Fase 2): se descarta, ver D3.

## Decisions

### D1. Vocabulario `wall` / `list` con migración al leer
`RatingViewMode` pasa a `"wall" | "list"`, `RATING_VIEW_MODES = ["wall", "list"]` y el defecto es `wall`.
`parseRatingViewMode` traduce los valores viejos: `graphic` → `wall`; `detailed` e `index` → `list`; cualquier otro,
el defecto. `useRatingViewMode`, al leer un valor viejo, reescribe la clave con el nuevo (una vez, en el mismo
efecto de montaje; un fallo al escribir se ignora como hoy). La clave de `localStorage` no cambia, así que nadie
pierde su preferencia y no queda basura de una clave anterior.

Alternativa descartada: conservar los ids `graphic`/`detailed` y solo cambiar las etiquetas. Deja un vocabulario que
no dice lo que muestra («detailed» sería la Lista) y obliga a explicar la equivalencia en cada lectura del código.

### D2. La fila de la Lista (`RatingsList.tsx` + `RatingListRow`)
`RatingsList` renderiza una `<ol>` (lista ordenada real: es un ranking cuando el orden es «Mejor nota», y la clase
de contenedor que `TuneScorePopover` usa para acotarse) con filas separadas por una línea fina. Cada fila es una
grilla:

| Columna | Contenido | Desde |
|---|---|---|
| Número | Posición dentro de su sección (`aria-hidden`: la `<ol>` ya la anuncia), solo con el orden «Mejor nota» | `sm` |
| Carátula | `CoverThumb` 48 px (44 en teléfono), enlazada sin ser parada de tabulación | siempre |
| Título | Título enlazado; debajo, artista · tipo · año según `display` (como hoy) | siempre |
| Estrellas | `StarRatingInput` compacto, editable como en Detallada (misma lógica de puntaje incoherente, aviso `role="status"` y error `role="alert"`) | `sm` |
| Puntaje | Ficha (`RatingLevelBadge`, 44 px) + nombre del nivel + mini regla (`ScoreBandRuler`) | siempre (nombre y regla desde `sm`) |

En el teléfono la fila queda en carátula, título (con las estrellas de solo lectura en la línea de detalle, para que
la nota en estrellas no desaparezca) y la Ficha; las estrellas se editan desde el diálogo, como hoy en el muro.

La Ficha se comporta igual que en el muro: con puntaje abre el diálogo (`actions.onEdit`); sin puntaje es la Ficha
punteada con «afinar» y la banda y abre `TuneScorePopover`. En la Lista el selector se abre debajo de la Ficha y alineado a su borde derecho
(`placement="below-end"`): la Ficha está en el borde derecho de la fila, así que abrir hacia la derecha ensancharía la
página en el teléfono antes de acotarse, y abrir encima de la primera fila lo dejaría bajo la cabecera fija. La lógica compartida (estado del selector, foco de
vuelta a la Ficha, `onUpdate` tras guardar) se extrae de `RatingTile` a un hook `useInPlaceTuning(entry, onUpdate,
onEdit)` que usan las dos. La lógica de cambio de estrellas se extrae de `MyRatingRow` a `useStarsEdit(entry,
onUpdate)`, para no duplicarla al borrar el archivo.

El número de posición se muestra solo con «Mejor nota» porque es lo único que lo vuelve un ranking: con «Peor nota»
el 1 sería la peor, y con «Más reciente» o «Título» un número no dice nada. La `<ol>` se mantiene en todos los
órdenes (sigue siendo una secuencia).

Alternativa descartada: conservar la tabla de Índice para pantallas anchas. Una tabla no admite bien la Ficha con
selector en el lugar ni la fila de dos alturas del teléfono, y era justamente la duplicación que se quiere quitar;
la grilla alinea las columnas igual con anchos fijos.

### D3. Mini regla de la banda (`ScoreBandRuler.tsx`)
Diez marcas, una por cifra de la banda de las estrellas (`bandScores`). Con puntaje, las anteriores se pintan con el
color del nivel a media opacidad, la del puntaje en el color pleno y más alta, y las siguientes en gris; sin
puntaje, las diez en gris. Es decorativa (`aria-hidden`): el puntaje y el nivel ya están en el nombre accesible de la
Ficha y en el texto visible. No se reutiliza en «Tu escala»: allí la regla es 1–100 con marcas por cantidad, otra
pregunta; reusar el componente forzaría dos escalas distintas en uno.

### D4. Conmutador de dos modos con nombre
`RatingsModeSwitcher` ofrece Muro y Lista con icono y nombre visible desde `md` (solo icono debajo, con el nombre
para lectores de pantalla y como `title`, que es lo que hace hoy en todos los tamaños). Con dos opciones y el ancho
nuevo cabe en la fila de la barra. Navegación con flechas igual que hoy.

### D5. Ancho `max-w-6xl` y sexta columna en el muro
La página pasa a `max-w-6xl` (1152 px, 1088 de contenido con el relleno), el mismo para los dos modos (requisito de
ancho único). El muro suma `xl:grid-cols-6` para que las carátulas no crezcan más de lo que crecían con cinco
columnas en 896 px (~170 px). «Tu escala», la bandeja y la barra se benefician del ancho sin otro cambio.

### D6. Componentes y textos que salen
Se borran `RatingsDetailed.tsx`, `RatingsIndex.tsx`, `MyRatingRow.tsx` (+ test) y `RatingScore.tsx` (+ test): sin
modos de fila con guion, nadie los usa (`LastTouchCard` de Inicio no los importa). `RatingsGraphic` pasa a
`RatingsWall` (solo nombre). Salen de `messages/{es,en}/ratings.json` las claves que queden sin uso (`viewMode.detailed`,
`viewMode.index`, `viewMode.graphic`, `colTitle`…`colScore`, `untunedAction` y la ayuda del guion, después de
comprobar con `rg` que no se usan) y entran `viewMode.wall`, `viewMode.list` y las de la fila nueva.

## Risks / Trade-offs

- [Quien usaba Índice para escanear una lista larga ve ahora carátulas y filas más altas (~64 px contra ~40 px)] →
  La Lista conserva la densidad razonable de Detallada y suma la posición y el nivel, que Índice no tenía; la
  búsqueda y los filtros de la Fase 2 cubren el «encontrar una». Si pesa, una variante compacta es una fase aparte.
- [Una preferencia `index` se lee como Lista, con carátulas] → Es la decisión de la persona (Índice se funde en
  Lista); la migración es silenciosa y el conmutador está a la vista.
- [El ancho nuevo cambia la medida de las páginas hermanas] → Solo cambia `/me/ratings`; Favoritos y Quiero escuchar
  conservan su ancho.
- [Muchas pruebas de `MyRatingsList` miran filas de Detallada (`article`, `86/100`, «Afinar puntaje»)] → Se reescriben
  contra la Lista con los mismos casos (orden, edición sin reordenar, borrar, agrupar, datos no repetidos).

## Migration Plan

Sin datos ni API. La preferencia guardada se traduce al leerla (D1). Reversión: revertir el commit; un valor `wall`
o `list` ya escrito se lee como inválido en la versión anterior y cae en su defecto (Gráfico), sin romper nada.

## Open Questions

- Ninguna bloqueante. Decisiones tomadas por defecto y revisables al implementar: ancho `max-w-6xl`; número de
  posición solo con «Mejor nota»; estrellas editables en la fila desde `sm`.
