## Context

Fase 2 de 4 del rediseño de `/me/ratings` (plan en `openspec/changes/archive/2026-12-05-redesign-ratings-score-phase1/design.md`).
La Fase 1 dejó en `main`:
- `src/lib/ratings/score-levels.ts`: `SCORE_LEVELS` (siete niveles con rango y colores), `levelForScore`,
  `levelForRating`; nombres en `messages/{es,en}/ratings.json` (`levels.*`).
- La Ficha (`RatingLevelBadge`) y el selector de banda (`TuneScorePopover`) en el modo Gráfico.

Estado actual de la cabecera y la barra:
- `RatingsSummary`: total y desglose por tipo, «Promedio 4,2★» y un histograma de diez botones que filtra por
  estrellas (`facets.stars`).
- `RatingsToolbar`: buscador y segmentos de tipo en una fila; Año, Década, Ordenar y Agrupar (`FilterSelect` con
  nombre visible) en otra; «Limpiar filtros».
- `RatingsModeSwitcher` en una tercera fila, alineado a la derecha.
- `MyRatingsList` guarda `facets` en estado y las ajusta en el lugar con `adjustFacets` (`ratings-shared.ts`) al
  cambiar estrellas, afinar o borrar, sin recargar ni reordenar.
- `listMyRatings` (`src/services/ratings/my-ratings.ts`) hace cinco consultas: total, página, años y una agrupada
  `(stars, type)` con las condiciones de la lista **menos** estrellas y tipo, de la que `deriveRatingFacets` saca
  `facets.stars` y `facets.types`.

Precedente de UI: `CollectionToolbar` tiene un botón «Filtros» con `aria-expanded`/`aria-controls`, borde ámbar con
filtros activos y su cantidad, y un panel que se muestra u oculta.

## Goals / Non-Goals

**Goals:**
- «Tu escala»: media, mediana, rango, regla 1–100 por niveles, leyenda con cantidades y contador sin afinar, del
  conjunto visible, ajustada en el lugar.
- Barra única con el panel «Filtros»; sin histograma.
- Bandeja «Por afinar» con las seis mejores sin puntaje y sus diez cifras.
- Ninguna consulta nueva por pedido de la lista; la bandeja pide solo al abrirse.

**Non-Goals:**
- Fases 3 y 4; filtrar por nivel; barra fija; cambios de ancho; tocar las filas Detallada e Índice.

## Decisions

### D1. La faceta `scale` sale de la consulta agrupada existente, ampliada con el puntaje
La consulta de facetas agrupa hoy por `(stars, type)` con las condiciones de la lista sin estrellas ni tipo. Se le
agrega `detailed_score` a la agrupación: `(stars, type, detailed_score)`. Como el puntaje siempre cae en la banda de
sus estrellas, salen como mucho ~220 filas (2 tipos × (100 puntajes + 10 bandas sin puntaje)), en la práctica muchas
menos. En TS, `deriveRatingFacets` sigue sumando por `(stars, type)` para `facets.stars` y `facets.types`, y una
función pura nueva `deriveScaleFacet(rows, active)` toma solo las filas que cumplen el filtro de estrellas y el de
tipo vigentes (así la escala respeta **todos** los filtros, como la lista) y devuelve:

```ts
scale: {
  scores: { value: number; count: number }[]; // solo valores con count > 0, de menor a mayor
  levels: Record<ScoreLevelId, number>;      // los siete, con 0 si no hay; sin puntaje cuenta por su banda
  untuned: number;                            // valoraciones sin puntaje
}
```

Invariantes (test de propiedades): `sum(levels) = sum(scores.count) + untuned = total`; el nivel de cada puntaje es
`levelForScore(value)`; las sin puntaje suman en `levelForRating({ stars, detailedScore: null })`.
- *Alternativa*: una consulta aparte con `percentile_cont`/`avg` en SQL. Se descarta: suma una consulta por pedido
  (la auditoría N+1 dejó un contador por pedido) y la media y la mediana se derivan exactas de `scores` en el
  cliente, que además las necesita para recalcularlas en el lugar al afinar.

### D2. Media, mediana y rango se calculan de `scores` con funciones puras compartidas
`src/lib/ratings/scale-summary.ts`: `summarizeScale(scores)` → `{ count, mean, median, min, max } | null` (`null` sin
puntajes). `mean` redondeada a entero (es la cifra que se muestra y la que da el color con `levelForScore`); la
mediana de una cantidad par es el promedio de las dos centrales, redondeado. Tests de propiedades: `min ≤ median ≤
max`, `min ≤ mean ≤ max`, invariancia al orden de `scores`, y coincidencia con el cálculo directo sobre la lista
expandida.
`adjustScale(scale, before, after)` (pura, en el mismo módulo) aplica un cambio local: quita `before` (si no es
`null`) y agrega `after` (si no es `null`), cada uno en `scores` o `untuned` y en su nivel. `adjustFacets` la llama
además de lo que ya hace con estrellas y tipos, respetando la misma regla de pertenencia al filtro de estrellas.

### D3. «Tu escala» (`RatingsScale.tsx`) reemplaza a `RatingsSummary`
Estructura (escritorio, una tarjeta con borde `ink-border` sobre `ink-surface`):
- Fila de contadores (sin cambios): total o «N resultados» y desglose por tipo, con la regla de contadores honestos.
- Izquierda: la cifra media en un cuadro con el color de su nivel (`levelForScore(mean)`), número en Space Grotesk
  56 px con `/100`, y debajo «Tu puntaje medio · mediana 82 · rango 41–99». Sin puntajes: «Aún sin puntajes» en
  `paper-muted` y sin cuadro de color.
- Centro: la regla 1–100. Siete segmentos con el color de cada nivel (de 1 a 100, de izquierda a derecha), rótulos
  0, 20, 40, 60, 80, 100, una marca vertical por cada valor de `scores` con altura proporcional a su cantidad (de 4
  px a 28 px) y color de su nivel, y una línea discontinua en la media. Es decorativa (`aria-hidden`): la leyenda y
  el texto de la media llevan los datos. Una marca por **valor** y no por valoración: escala a bibliotecas de
  cualquier tamaño sin el apilado de pines del mockup.
- Derecha: «21 sin afinar» como botón que abre la bandeja y lleva el foco a ella (oculto si `untuned = 0`).
- Debajo, la leyenda: `<ol>` de los siete niveles de Muy bajo a Muy alto (mismo sentido que la regla), cada uno con
  su muestra de color, nombre, rango y cantidad; un nivel con 0 se atenúa. Siete columnas desde `sm`; cuatro y tres
  en el teléfono.
- Se oculta entera con la biblioteca vacía y sin filtros (como el histograma hoy); con filtros y 0 resultados se
  muestra solo la fila de contadores.

La tarjeta usa el título «Tu escala» como encabezado `h2` visualmente discreto; con filtros, un subtítulo «De estos
resultados» deja claro que describe el conjunto visible.

### D4. Barra única con el panel «Filtros»
`RatingsToolbar` pasa a una fila (escritorio): buscador (flexible), segmentos de tipo, `FilterSelect` de Ordenar,
botón «Filtros» y `RatingsModeSwitcher` (que deja su fila propia). En el teléfono el buscador ocupa su fila y el
resto se reparte en la siguiente.
«Filtros» sigue el patrón de `CollectionToolbar`: `<button aria-expanded aria-controls>`, borde y texto ámbar con
el panel abierto o con filtros activos, y la cantidad de filtros activos del panel (Año o Década, Estrellas, y
Agrupar si no es «Por tipo»). El panel es una fila con `FilterSelect` de Año, Década, Estrellas y Agrupar (los cuatro
con nombre visible) y «Limpiar filtros». No es modal ni se cierra solo: se abre y se cierra con el botón. Si la
página carga con filtros del panel activos en la URL, el panel arranca abierto para que se vean.
El selector de Estrellas ofrece «Todas» y los diez valores de 5 a ½, cada uno con su cantidad de `facets.stars`
(«4,5★ · 3»); un valor con 0 queda deshabilitado salvo que sea el activo (así siempre se puede quitar).
«Limpiar filtros» conserva la regla de un solo control visible: cuando hay filtros pero el panel está cerrado, se
muestra junto al botón «Filtros»; con el panel abierto, dentro de él; con el estado vacío filtrado, solo el del
estado vacío.
- *Alternativa*: el panel como popover flotante. Se descarta: con cuatro selectores y teclado un panel en el flujo
  es más simple y no tapa la lista.

### D5. Bandeja «Por afinar» (`TuneTray.tsx`)
`<section>` entre «Tu escala» y la barra, con un encabezado que es un botón (`aria-expanded`, `aria-controls`):
«Por afinar · 21» y a la derecha «Afinar ahora» / «Cerrar». Cerrada por defecto; oculta si `scale.untuned = 0`.
Al abrirse pide `getMyRatings(1, 6, { ...filtrosVigentes, untuned: true, sort: "best" })` con React Query
(`queryKeys.myRatings` con `untuned`), así que muestra las seis sin puntaje con mejores estrellas del conjunto
visible. Cada una es una tarjeta: carátula de 44 px, título y artista (enlace a la ficha), estrellas, y las diez
cifras de su banda en una fila (`h-7`, `h-11` con puntero grueso), con el borde del color del nivel.
Elegir una cifra llama a `saveRating(type, id, { stars, detailedScore })` (los diez valores salen de
`scoreRange(stars)`, coherentes por construcción); al guardar:
1. la tarjeta sale de la bandeja y se anuncia «Puntaje guardado: 86» en la región `status` de la página;
2. `MyRatingsList.updateLocal(id, entry, before)` actualiza la entrada si está cargada en la lista (sin reordenar) y
   ajusta las facetas, incluida `scale` (D2), aunque la entrada no esté cargada (por eso recibe `before`);
3. se invalida la consulta de la bandeja para traer la siguiente.
Si falla, la tarjeta queda con «No pudimos guardar el puntaje. Intenta de nuevo.» (`role="alert"`). Con la bandeja
vacía tras afinar todo, se oculta. El foco, tras guardar, pasa a la primera cifra de la tarjeta siguiente o, si no
queda ninguna, al encabezado de la bandeja.
Las diez cifras se generan con una función compartida con `TuneScorePopover` (`bandScores(stars)`), no duplicada.

### D6. API: `untuned=true`
`MyRatingsFiltersSchema` suma `untuned: z.boolean().optional()`; la ruta acepta `untuned=true` (cualquier otro valor
→ `400 VALIDATION_ERROR`; ausente = sin filtro). En el servicio agrega `rating.detailed_score IS NULL` a las
condiciones de la lista **y** de las facetas (la bandeja no usa las facetas, pero así son coherentes con `items`).
No se refleja en la URL de la página: es interno de la bandeja.

## Risks / Trade-offs

- [La media se muestra redondeada y su color puede caer en el nivel vecino de un valor no redondeado] → Se usa la
  misma cifra redondeada para el texto y el color; nunca discrepan.
- [Con un filtro de estrellas, «Tu escala» mira una sola banda y la regla se ve casi vacía] → Es honesto con lo
  filtrado; el subtítulo «De estos resultados» lo explica.
- [Quitar el histograma pierde el filtro de estrellas a un clic] → Pasa a dos clics dentro de «Filtros», con la
  cantidad de cada valor a la vista; fue decisión de la persona.
- [Afinar desde la bandeja una entrada no cargada en la lista] → `updateLocal` recibe `before` y ajusta las facetas
  igual; la entrada aparece afinada cuando se cargue esa página.
- [La consulta agrupada crece de ~20 a ~220 filas] → Sigue siendo una sola consulta acotada por usuario; se mide con
  el contador de consultas por pedido en la verificación.

## Migration Plan

Sin migraciones ni datos nuevos. Los campos de la API son aditivos. Los enlaces existentes con `?stars=4` siguen
funcionando: el filtro aparece en el panel «Filtros», que arranca abierto.

## Open Questions

- Ninguna para esta fase. La Fase 3 decide si la regla de «Tu escala» reutiliza la mini regla de las filas.
