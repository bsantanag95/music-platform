## Context

- **Escala de niveles** (`src/lib/ratings/score-levels.ts`, spec `score-levels`): siete niveles del puntaje 1–100 con
  fondo y tono del número. Hoy la paleta es «contraste» (Muy alto `#f2c14e` dorado … Muy bajo `#d4574f`), con el número
  en tinta `#14120f` en todos. La usan `/me/ratings` (Ficha, «Tu escala», Lista), y por derivación la escala de la casa
  (`src/lib/share/score-scale.ts`): imágenes, Láminas (`ScoreBadge`, curva), tier lists y la página de un artista en el
  perfil. Todos los componentes ya leen `level.background` y `level.foreground`.
- **Resto de la plataforma** (spec `rating-display`, «La nota no se codifica con color»): el puntaje `86/100` va en
  tono neutro junto a las estrellas. Lo pintan `StarRatingValue` (fila de estrellas + número, nueve superficies) y
  piezas propias: el botón de puntaje de `AlbumRelationPanel`, `SongRelationPanel` y `AlbumQuickActions`
  (`detailScale`), el valor de `RatingDetailDialog`, la reseña propia (`ReviewArticle`), la forma compacta
  `★ 86/100` (`FeedActivityList`, `CompactActivityRow`, `ActivityCard`, `PopularCommentsTabs`) y la página pública
  de una Lámina (`users/[username]/cards/[id]`).
- Las medias de la comunidad (cabecera de álbum y canción, búsqueda, género) son medias de estrellas, no puntajes.

## Goals / Non-Goals

**Goals:**
- Una paleta que se lea sola como escala de mejor a peor (verde → amarillo → rojo).
- Que todo puntaje 1–100 visible tenga el color de su nivel, con una sola pieza visual compartida.
- Excepciones explícitas y comprobables, no decididas superficie por superficie al implementar.

**Non-Goals:**
- Cambiar las estrellas (siguen ámbar), los rangos de los niveles o en qué superficies se muestra el puntaje.
- Colorear medias de la comunidad o valoraciones sin puntaje fuera de la biblioteca.
- Mostrar nombres de nivel fuera de `/me/ratings`.

## Decisions

### D1. Paleta semáforo
| Nivel | Rango | Fondo | Número | Contraste número | Contraste con la página |
|---|---|---|---|---|---|
| Muy alto | 91–100 | `#2fae5a` (verde intenso) | tinta | 6,5:1 | 6,5:1 |
| Alto | 81–90 | `#86c96a` (verde claro) | tinta | 9,4:1 | 9,4:1 |
| Medio alto | 71–80 | `#b3cd4c` (verde-amarillo) | tinta | 10,5:1 | 10,5:1 |
| Medio | 61–70 | `#e6d94f` (amarillo limón) | tinta | 12,8:1 | 12,8:1 |
| Medio bajo | 41–60 | `#ec9a45` (amarillo-rojo) | tinta | 8,3:1 | 8,3:1 |
| Bajo | 21–40 | `#e0614f` (rojo) | tinta | 5,3:1 | 5,3:1 |
| Muy bajo | 1–20 | `#b2352f` (rojo profundo) | papel `#f2ede4` | 5,2:1 | 3,1:1 |

La «página» es el fondo `--color-ink`; ≥ 3:1 asegura que la ficha se distinga del fondo (contraste no textual).
El test de `score-levels` comprueba: número ≥ 4,5:1, fondo ≥ 3:1 contra la página, siete fondos distintos, tonos
(hue) que bajan de forma monótona de Muy alto a Muy bajo (verde → amarillo → rojo) y ninguno a menos de 10° de tono del
ámbar de las estrellas (`--color-amber`, `#e8b84b`, 42°): el amarillo de Medio es limón (55°) y no dorado, porque va
pegado a una estrella ámbar. Los valores pueden afinarse en el recorrido del navegador sin
romper esas reglas.
- *Alternativa*: número en tinta en los siete niveles. Se descarta: sobre un rojo profundo la tinta queda en 4,1:1; un
  rojo más claro haría Bajo y Muy bajo casi iguales, y la persona pidió que el más bajo sea más intenso.

### D2. Sin dorado; el ámbar es de las estrellas
The Rarity Rule de `DESIGN.md` reservaba el dorado a 91–100. Con la paleta semáforo ninguna nota es dorada, y el
ámbar queda como único color de las estrellas (regla ya vigente en `rating-display`). `DESIGN.md` y `sharing.md` §5.3
se actualizan; las imágenes conservan el ámbar en la marca (monograma) y en las estrellas.

### D3. Una ficha compartida: `ScoreChip`
Componente nuevo `src/components/ratings/ScoreChip.tsx`: un recuadro redondeado con el fondo y el tono del nivel,
`86` en peso medio y `/100` más pequeño y atenuado dentro del mismo recuadro, en `font-data`. Tres tamaños: `sm` (filas
densas, forma compacta), `md` (paneles, tarjetas) y `lg` (valor del diálogo). Por defecto es decorativo
(`aria-hidden`): el valor ya lo anuncia la etiqueta accesible de la nota que lo contiene, que no cambia. Con `announce`
se lee su texto (`86/100`): lo usa la forma compacta (`CompactRatingValue`, `home/compact-rating.tsx`) y la página de
una Lámina, donde antes el número era texto y nada más lo anunciaba. Lleva `data-level` para tests.
- `StarRatingValue` con `showScore` y puntaje: estrellas + `ScoreChip` en lugar del número neutro.
- Forma compacta `★ 86/100`: la estrella ámbar y, al lado, `ScoreChip sm`. Sin puntaje sigue `★ 4,5`.
- Botón de puntaje de los paneles y acciones rápidas: el botón conserva su forma y foco; su contenido pasa a ser el
  `ScoreChip`. Sin puntaje, el `+` neutro de hoy.
- La Ficha de la biblioteca (`RatingLevelBadge`) y `ScoreBadge` de las Láminas no cambian de forma: ya colorean.
- *Alternativa*: solo el número en color, sin fondo. Se descarta: sobre fondo oscuro, el rojo profundo y el verde
  intenso no llegan a 4,5:1 como texto, y la ficha es la misma pieza que la persona ya ve en su biblioteca.

### D4. Excepciones
El puntaje se muestra sin color en:
1. **Texto corrido**: avisos de guardado (`RatePanel`: «★ 86/100 · Título»), tooltips (columna «Tú» de la discografía),
   notificaciones y frases dentro de un párrafo. Una ficha a mitad de frase rompe la lectura.
2. **Etiquetas accesibles y texto alternativo**: no son visibles.
3. **Controles para elegir un puntaje**: el deslizador del diálogo y sus botones son opciones, no notas; el
   valor ya elegido sí se muestra con su `ScoreChip` (diálogo) o su Ficha (biblioteca).
4. **Medias de la comunidad**: son medias de estrellas (1–5); se siguen mostrando con estrellas, sin convertirlas.
- Las valoraciones sin puntaje siguen sin color fuera de la biblioteca (la Ficha punteada es solo de `/me/ratings`).

### D5. Imágenes y caché
`score-scale.ts` ya deriva de `score-levels`, así que imágenes, Láminas, curva, tier lists y la página de artista
del perfil cambian solas. `SCORE_SCALE_VERSION` pasa de 2 a 3 para que las imágenes de catálogo servidas como
inmutables cambien de URL. Las etiquetas de nivel de la tier list (S…F) usan el tono del número del tramo, así que
la F se escribe en claro sobre el rojo profundo.

### D6. Feed y color de acento
`activity-feed` reserva el color de acento (ámbar) en reposo a la representación del rating. Las fichas de nivel no
son el acento: la estrella sigue en ámbar y el puntaje va en su ficha. No hace falta cambiar esa regla.

## Risks / Trade-offs

- [Más color en el feed e Inicio] → la ficha es pequeña (`sm`) y solo aparece con puntaje; las valoraciones solo con
  estrellas no cambian. Se revisa en el navegador a 1440 y 375 px.
- [Rojo y verde con daltonismo] → el número siempre está escrito; el color refuerza y nunca es el único portador.
- [Rojo de Muy bajo parecido al color de error (`--color-danger`, `#d96c5f`)] → el rojo profundo `#b2352f` es más
  oscuro y va siempre con un número dentro de una ficha; los errores son texto o bordes, no fichas con cifras.
- [Las tier lists ya compartidas cambian de color] → es el objetivo (una sola escala); D5 evita mezclas en caché.

## Migration Plan

Sin datos ni API. Desplegar el código; las URLs de imagen cambian solas por `SCORE_SCALE_VERSION`.

## Open Questions

- Ninguna bloqueante. Los tonos exactos pueden ajustarse en el recorrido del navegador dentro de las reglas de D1.
