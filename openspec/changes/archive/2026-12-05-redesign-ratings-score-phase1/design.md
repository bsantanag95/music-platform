## Context

`/me/ratings` pasó por tres fases en octubre de 2026 (`refine-ratings-page-phase1`, `redesign-ratings-header-toolbar`,
`redesign-ratings-views`). La auditoría del 2026-12-04 (`mockups/me-ratings-2026-12/index.html`) encontró que el
puntaje 1–100 es el texto más pequeño de la página, que lo no afinado es un guion sin acción y que hay 24 controles
antes de la primera valoración. La persona eligió el mockup D: el muro de la propuesta A, la mini regla y la bandeja
«Por afinar» de B, y una escala de color de siete niveles con la insignia «Ficha» y la paleta «contraste».

Restricciones vigentes que este cambio toca:
- `rating-display`: «La nota no se codifica con color», «el puntaje SHALL ser secundario a las estrellas» y ningún
  «chip numérico» para la nota.
- `detailed-score`: «las estrellas SHALL seguir siendo la nota protagonista en todas las superficies».
- `share-images` define la «escala de la casa» de seis tramos para las láminas (`src/lib/share/score-scale.ts`);
  las tier lists (`tier-laminas`) tienen exactamente seis niveles, S a E, uno por tramo.

Decisiones de la persona (2026-12-04): el color solo en «Mis valoraciones»; láminas y tier lists pasan a los mismos
siete tramos (Fase 4); modos Muro y Lista (Índice se fusiona en Lista, Fase 3); Año, Década, Estrellas y Agrupar van
dentro de «Filtros» y el histograma desaparece (Fase 2).

## Plan por fases

1. **Fase 1 — este cambio (`redesign-ratings-score-phase1`)**: módulo de niveles, excepciones de spec, Ficha en el
   modo Gráfico y afinado en el lugar con el selector de banda.
2. **Fase 2 — «Tu escala», barra única y «Por afinar»**: cabecera con la media de tus puntajes en su color, mediana
   y rango, regla 1–100 pintada por niveles con una marca por puntaje, leyenda de niveles con cuántas valoraciones
   hay en cada uno y contador de lo no afinado. Barra única (búsqueda, tipo, orden y un botón «Filtros» con Año,
   Década, Estrellas y Agrupar); se quita el histograma. Bandeja plegable «Por afinar» con lo más alto sin puntaje y
   sus diez cifras. API: facetas de puntaje (valores para la regla, conteo por nivel incluyendo los no afinados por
   su banda, total sin puntaje) y un filtro de solo no afinados para la bandeja.
3. **Fase 3 — Lista y dos modos**: Detallada e Índice se fusionan en «Lista» (fila numerada, número en el color de
   su nivel, nombre del nivel y la mini regla de 10 marcas dentro de la banda); los modos pasan a Muro y Lista con
   migración de la preferencia guardada (`graphic` → Muro, `detailed` e `index` → Lista); se revisa el ancho único
   (el mockup usa ~1200 px). El guion «Sin afinar» de las filas pasa a la Ficha punteada.
4. **Fase 4 — láminas y tier lists a siete tramos**: `score-scale.ts` deriva sus tramos de `score-levels.ts`; la
   leyenda de las imágenes y las tier lists siguen la misma escala. Ver «Open Questions».

## Goals / Non-Goals

**Goals:**
- Un único módulo con los siete niveles, sus rangos, nombres y colores, con el contraste comprobado por test.
- La Ficha como forma principal del puntaje en el muro, sin perder estrellas, enlace a la ficha ni accesibilidad.
- Afinar desde el muro con un clic más, sin abrir el diálogo.

**Non-Goals:**
- Fases 2 a 4. En particular, no se toca `src/lib/share/score-scale.ts` ni ninguna lámina.
- Colorear la nota en otras superficies (álbum, canción, feed, perfil): siguen sin color por valor.

## Decisions

### D1. Módulo nuevo `src/lib/ratings/score-levels.ts`, no editar `score-scale.ts` en esta fase
Define `SCORE_LEVELS` (siete entradas `{ id, min, max, background, foreground }` de Muy alto a Muy bajo),
`levelForScore(score)` y `levelForRating({ stars, detailedScore })` (sin puntaje usa `scoreRange(stars)` de
`src/lib/rating-range.ts`, cuya banda cae siempre en un único nivel). Los nombres no viven en el módulo sino en
`messages/{es,en}/ratings.json` (`levels.veryHigh`…), por idioma.
- *Alternativa*: pasar ya `score-scale.ts` a siete tramos. Se descarta en la Fase 1 porque arrastra las láminas, la
  leyenda de las imágenes y las tier lists (seis niveles fijos con datos guardados), que tienen su propia decisión
  pendiente. Durante las fases 1–3 conviven dos escalas (la de la página con siete y la de las láminas con seis); la
  Fase 4 las une con `score-levels.ts` como fuente.

### D2. Paleta «contraste» en hex dentro del módulo, con test de contraste
Colores: Muy alto `#f2c14e`, Alto `#a9c46c`, Medio alto `#5fae8a`, Medio `#5b8fb0`, Medio bajo `#8f7bb3`, Bajo
`#e0884a`, Muy bajo `#d4574f`; número en `--color-ink` (`#14120f`) en los siete, con contraste medido entre 4,70:1 y
11,1:1. Un test recorre los niveles y exige ≥ 4,5:1 (fórmula WCAG, como `score-scale.test.ts`), que los rangos
cubran 1–100 sin huecos ni solapes y que cada banda de estrellas caiga en un único nivel. Se aplican con `style`
en línea (como `ScoreBadge`): son datos de la escala, no tokens de tema. `DESIGN.md` documenta la paleta y que solo
Muy alto usa un dorado (The Rarity Rule se mantiene: en la pared real son pocas carátulas).
- *Alternativa*: tokens en `globals.css` (`--color-level-*`). Se descarta porque el test de contraste y la Fase 4
  (renderizador de imágenes, que no lee CSS) necesitan los valores en TS; duplicarlos obligaría a otro test de
  sincronía como `brand-tokens.test.ts`.

### D3. La Ficha es un botón sobre la carátula, separado del enlace
`RatingLevelBadge` (nuevo) dibuja: con puntaje, un cuadro de 52 px (44 px bajo `sm`) en la esquina inferior izquierda,
fondo del nivel, el número en Space Grotesk 700 de 28 px y `/100` debajo; sin puntaje, el mismo cuadro con fondo de
tinta translúcido, borde punteado del color del nivel de sus estrellas, «afinar» y la banda («91–100»). Es un
`<button>` hermano del enlace de la carátula (no anidado: un botón dentro de un enlace es HTML inválido), posicionado
en absoluto sobre el contenedor. Nombre accesible: «Editar la nota de {título}: 86, Muy alto» o «Afinar {título}
entre 91 y 100». La etiqueta del enlace de la carátula conserva título, artista, tipo, estrellas y «86/100» o «Sin
afinar», y suma el nombre del nivel. En la leyenda, la fila de estrellas pequeña sigue y a su derecha el nombre del
nivel en mono (solo con puntaje), así el color nunca es la única señal.
- *Alternativa*: Ficha dentro del enlace con `stopPropagation`. Se descarta por el anidado inválido y porque el
  lector de pantalla leería un control dentro de un enlace.

### D4. Afinar en el lugar con `TuneScorePopover`
Al activar la Ficha punteada se abre un popover anclado a la carátula con el texto «Tus estrellas dejan el puntaje
entre 91 y 100» y diez botones (91…100). Elegir uno llama a `saveRating(type, id, { stars, detailedScore })`: la
coherencia está garantizada porque los diez valores salen de `scoreRange(stars)`, y la API la valida igual. Al
guardar, `MyRatingsList.updateLocal` actualiza la entrada en el lugar (sin reordenar; las facetas de estrellas no
cambian porque las estrellas son las mismas) y el foco vuelve a la Ficha, ya rellena. Si falla, el popover queda
abierto con «No pudimos guardar el puntaje» (`role="alert"`). Un enlace «Más opciones» abre el diálogo completo
(`RatingDetailDialog`, que también permite cambiar estrellas y borrar). Escape o un clic fuera lo cierran y el foco
vuelve a la Ficha. Es un `role="dialog"` no modal con `aria-labelledby` al texto. Con puntero grueso los botones
miden 44 px de alto (dos filas de cinco).
- *Alternativa*: abrir siempre el diálogo actual. Se descarta: es lo que hay hoy y no invita a afinar; el mockup
  probó que diez botones de la banda son más rápidos y enseñan la relación estrellas↔puntaje.

### D5. Grilla de la pared: 2 → 3 → 4 → 5 columnas, mismo ancho de página
Con el `max-w-4xl` actual y seis columnas la carátula mide ~139 px y una Ficha de 52 px taparía más de un tercio.
La grilla pasa a `grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5` (~163 px a `lg`). Las seis primeras
carátulas siguen con carga prioritaria (cubren la primera fila con cualquier número de columnas). El ancho de la
página no cambia en esta fase porque también rige a Detallada e Índice; la Fase 3 lo revisa con la Lista.

### D6. Excepción de spec acotada y explícita
Se modifican `rating-display` (tres requisitos) y `detailed-score` (uno) con una excepción nombrada para la biblioteca
propia «Mis valoraciones», no una relajación general. La regla «Notas distintas, mismo tratamiento» sigue rigiendo en
todas las demás superficies, y el principio de `sharing.md` §5.3 («rangos, no adjetivos») se respeta en las láminas;
los nombres de nivel describen el puntaje propio («Muy alto»), no la obra, y solo los ve su dueño.

## Risks / Trade-offs

- [Dos escalas conviven (siete niveles en la página, seis tramos en las láminas) hasta la Fase 4] → La Fase 4 está
  en el plan con decisión pendiente; los rangos altos (≥ 41) coinciden en ambas, solo difiere 1–40.
- [El dorado de Muy alto se acerca al ámbar de las estrellas] → El número va en tinta sobre el fondo, las estrellas
  son contornos ámbar pequeños bajo la carátula; distinta forma y tamaño. `DESIGN.md` lo registra.
- [Colores distinguibles con daltonismo] → El número y el nombre del nivel siempre están escritos; la paleta varía
  en luminosidad (de 4,7:1 a 11,1:1 contra la tinta) además del tono.
- [La Ficha tapa una esquina de la carátula] → 52 px sobre ~163 px a `lg`; la carátula sigue entera en la ficha del
  álbum. Se mantiene fuera de la zona de la marca de tipo (esquina superior derecha).
- [Guardar desde el popover sin confirmación] → El valor siempre es coherente con las estrellas y se puede volver a
  cambiar desde la misma Ficha; no hay pérdida de datos.

## Migration Plan

Sin migraciones ni cambios de API. Se despliega con el resto; revertir el commit restaura la pared anterior.

## Open Questions

- (Fase 4) Tier lists: agregar un séptimo nivel (F) o juntar Bajo y Muy bajo en E. Recomendación: siete niveles,
  porque «una sola escala» fue la decisión; requiere migrar las tier lists guardadas (E pasa a Bajo o Muy bajo según
  la nota de cada ítem).
- (Fase 4) Paleta de las láminas: adoptar «contraste» o conservar los tonos de la casa con siete tramos.
  Recomendación: «contraste», para que la imagen compartida se vea como la página.
