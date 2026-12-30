# Valoraciones y comentarios — el núcleo social base

**Fase:** 4 (roadmap). **Estado:** implementado y validado
(`01-domain/business-rules.md`, `03-data/sql-model.md`).

Este documento describe el comportamiento del feature base tal como quedó definido en la
Fase 0. `listening-diary-and-ratings.md` propone una capa adicional sobre esta base (el
historial de escuchas) — leer ese documento para la evolución del feature, no como
reemplazo de lo que sigue.

## Qué se puede valorar y comentar

Tres niveles, cada uno independiente: **artista**, **álbum** (concepto, no edición), y
**canción** (grabación única, sin importar en cuántos discos aparece). El modelo de datos
(`rating`, `comment`) acepta los tres por igual.

**La presentación ya no es igual en los tres** (cambio `rebalance-catalog-detail-pages`,
Fase 1 de `redefine-content-hierarchy`), porque el álbum es la unidad cultural central:

- **Álbum**: estrellas + reseña primarias (ver también `ratings-and-comments` / reseñas).
- **Canción**: la expresión primaria es la **reacción cualitativa** del diario
  (`liked` / `loved` / `obsessed` / `neutral` / `disliked`); las **estrellas** siguen
  disponibles pero detrás de una divulgación ("más") colapsada por defecto (abierta si el
  usuario ya valoró). La página muestra además una **reacción agregada pública** de la
  comunidad. Sin bloque de reseñas.
- **Artista**: **sin estrellas** ni promedio de estrellas en la página. Solo notas cortas
  de la comunidad ("nota / contexto / empezá por aquí"). Un rating de artista creado antes
  del cambio se conserva en la base, inerte en la UI.

## Estrellas y valoración detallada (refinamiento opcional)

Las **estrellas** (0.5 a 5, pasos de 0.5) son siempre la nota protagonista; la
**valoración detallada** (1 a 100, opcional) es un **refinamiento** de ellas, no una segunda
escala con vida propia. Sirve a quien rankea fino (desempatar, ordenar una discografía),
nunca como requisito para valorar. Cuando existe, cae dentro de la banda de las estrellas,
forzado a nivel de base (`CHECK`), no solo de interfaz. Las bandas son más angostas cuanto más
alta es la nota (cambio `rescale-detailed-score-bands`, ADR 0081): 0.5★ → 1-20, 1★ → 21-35,
1.5★ → 36-50, 2★ → 51-60, 2.5★ → 61-70, 3★ → 71-80, 3.5★ → 81-85, 4★ → 86-90, 4.5★ → 91-95 y
5★ → 96-100. Los puntajes guardados antes del cambio se reescalaron dentro de su banda, sin
cambiar las estrellas (4★ con 78 pasó a 4★ con 89).

- **Entrada en cualquier orden** (cambio `define-detailed-score`). Se puede puntuar primero
  con el número: las estrellas se derivan de su banda (p. ej. 86 → 4★, 92 → 4,5★). En el panel
  "Tu relación" (álbum y canción) y en el menú «…» de un disco el puntaje está **a la vista**
  (cambio `surface-detailed-score-input`): una casilla «/100» junto a las estrellas, que se guarda con
  Enter o al salir (Escape o una cifra fuera de 1–100 se descartan), y, con estrellas y sin puntaje,
  las cifras de su banda debajo (un clic guarda). El panel ofrece además «?» (tabla de tramos),
  destacar y quitar la nota; en el menú «…», «Opciones de la nota» abre el diálogo. El panel «Valorar» de cada pista
  de la lista de canciones del álbum lleva lo mismo (cambio `add-track-score-input`): casilla «/100» (guarda solo
  `{ detailedScore }`, el servidor deriva las estrellas) y, con estrellas y sin puntaje, las cifras de su banda.
- **Diálogo con deslizador** (cambio `refine-detailed-score-dialog`; «Mis valoraciones» y las opciones
  del menú «…»): con estrellas se limita a su tramo (4★ → 86–90) y guardar no las cambia; sin estrellas va
  de 1 a 100 con una fila de estrellas en vivo. La API de valoración acepta `{ detailedScore }` solo
  (compatible hacia atrás con `{ stars }` y `{ stars, detailedScore }`); sin ninguno responde `400`.
- **Coherencia.** `{ stars, detailedScore }` incoherente → `400 INVALID_RATING`; el puntaje
  fuera de 1–100 o no entero → `400 VALIDATION_ERROR`. La base y el servidor siguen siendo
  la fuente de verdad; la derivación es su inversa exacta.
- **La franja de comunidad, en estrellas.** Expresa la media y la distribución **solo en estrellas**. La única cifra
  1–100 de la comunidad es la «Nota de la comunidad» (ver más abajo, ADR 0088), que cuenta todas las valoraciones; un
  promedio solo de los puntajes detallados no se muestra (el campo `averageDetailedScore` del contrato se conserva, sin
  uso visible).

**Edición:** una nueva valoración de un usuario sobre el mismo objetivo **reemplaza** a la
anterior — no hay historial en `rating` (eso es justamente lo que
`listening-diary-and-ratings.md` propone agregar por separado, sin tocar esta garantía).
También puede **borrarse** (estrellas y puntuación detallada), como si nunca se hubiera
valorado; la reseña, si existe, se conserva porque es un objeto con lifecycle propio.

## Representación de la nota (cambio `unify-rating-representation`)

La nota de un usuario se dibuja **siempre con estrellas**, en todas las superficies
(panel "Tu relación", tracklist, feed de actividad, valoraciones destacadas y reseñas del
perfil, índice y artículo de reseña, comentarios populares, marcas de la discografía y
compositor de reseñas). Ninguna superficie usa otro símbolo (barras, medidores, chips
numéricos) para ese dato.

- **Dos formas.** La **fila** de cinco estrellas dibujadas (llenas, medias o vacías) en las
  superficies donde la nota es protagonista; la **forma compacta** `★ 4,5` (una estrella y
  el número) en las superficies densas donde no cabe una fila (marca sobre la carátula de
  la discografía, fila compacta del feed —incluidas las corridas plegadas—, comentarios
  populares). La media estrella se dibuja como media estrella, no con el carácter `½`. La
  forma compacta SIEMPRE lleva la estrella: nunca un número suelto.
- **Formato del número.** El valor se formatea con la convención del idioma (coma decimal
  en español: `4,5`; punto en inglés: `4.5`), en la fila y en la compacta por igual; no se
  muestra el string crudo de la base.
- **Ámbar.** El relleno de la estrella es el único uso de ámbar de la representación; las
  estrellas vacías son un contorno neutro.
- **Accesibilidad.** Cada nota expone su valor como una sola imagen con una etiqueta que
  incluye el valor en estrellas (y el puntaje detallado en las superficies que lo muestran);
  los glifos son decorativos.
- **Un solo control de selección.** Elegir o cambiar estrellas (panel "Tu relación",
  compositor de reseñas) usa el mismo control de cinco estrellas con media estrella, con
  navegación por teclado. No se ofrece una fila de botones numéricos como alternativa.

### Puntaje detallado: formato y dónde se muestra (cambio `define-detailed-score`)

- **Formato.** Se muestra como `86/100`. Cuando una superficie lo muestra y existe, va junto
  a la fila de estrellas **en lugar** del número de estrellas (`4,5`); sin puntaje (o en una
  superficie que no lo muestra) se muestra `4,5`. Nunca ambos, y nunca el formato viejo
  `4,5 · 87`.
- **Dónde sí.** El panel "Tu relación" (álbum y canción), la reseña propia (para su autor),
  las valoraciones destacadas del perfil, el **feed de actividad** (fila, fila fusionada de
  opinión y, como `★ 86/100`, la corrida plegada; también el rastro propio de Inicio —
  `expand-feed-coverage`, 2026-10-06, revierte D7 para el feed: el /100 gana relevancia social)
  y, sin mostrarse, como desempate del orden "Tú" de la discografía.
- **Dónde no.** Las reseñas del perfil, la tracklist, las carátulas de la discografía y las
  demás filas compactas (`★ 4,5`).
- **El puntaje se colorea por su nivel en toda la plataforma** (cambio `color-scores-sitewide`,
  2026-12-06; antes solo en «Mis valoraciones»). Siete niveles (Muy alto 91–100, Alto 81–90, Medio alto
  71–80, Medio 61–70, Medio bajo 51–60, Bajo 21–50, Muy bajo 1–20, alineados con las bandas de las estrellas; `src/lib/ratings/score-levels.ts`) con
  la paleta «semáforo»: verde intenso, verde claro, verde-amarillo, amarillo limón, amarillo-rojo, rojo y
  rojo profundo. Fuera de la biblioteca el puntaje va en la ficha compartida `ScoreChip`
  (`src/components/ratings/ScoreChip.tsx`: `86` y `/100` sobre el color del nivel): junto a las estrellas
  (`StarRatingValue`), en la forma compacta `★ 86/100` del feed, Inicio y «Comentarios populares», en el
  en la casilla «/100» del panel «Tu relación» y del menú «…», en el valor del diálogo del puntaje
  (cambia de color al mover el deslizador), en la reseña del autor y en la página pública de una Lámina;
  en «Mis valoraciones» la Ficha toma el mismo color. Las estrellas no cambian: siguen ámbar y ningún
  nivel es dorado. El color refuerza: el número siempre va escrito y la etiqueta accesible lo lleva.
- **Dónde el puntaje no lleva color.** El texto corrido (aviso de guardado del panel de valorar,
  tooltip de la columna «Tú» de la discografía, notificaciones), las etiquetas accesibles, los controles
  para elegir un puntaje (la tira de cifras, el deslizador del diálogo y sus botones) y las medias de la comunidad, que son
  medias de estrellas. Una valoración solo con estrellas sigue sin color fuera de la biblioteca.

## Reseñas en la página de álbum

Cambio `redesign-album-page` (2026-09):

- La **valoración propia** se edita en el panel "Tu relación" de la cabecera del álbum; la
  media de la comunidad vive en el bloque de comunidad (con umbral mínimo de 5 valoraciones
  para media e histograma). Desde `rework-album-relation-panel` las estrellas se eligen en
  línea (un clic guarda). El puntaje detallado se escribe o se elige
  en el propio panel, con o sin estrellas previas (ver "Entrada en cualquier orden");
  cambiar las estrellas descarta
  el puntaje detallado y lo avisa, en lugar de chocar con el `CHECK` de `rating`.
- **Nota de la comunidad 1–100** (`add-community-score-badge`, ADR 0088): insignia circular arriba a la derecha de la
  identidad del álbum y de la canción, solo el número con el borde del color del nivel. Es el promedio de las valoraciones
  donde cada una aporta su puntaje detallado o, sin él, el centro de su banda (`scoreCenterForStars`); entero y solo
  desde 5 valoraciones (bajo el umbral no se dibuja nada). La franja de comunidad sigue con la media en estrellas.
- **Formato de la nota de la comunidad en los listados** (`add-community-score-toggle`): en las canciones de un álbum, la
  opción «Nota de la comunidad» (apagada por defecto) muestra por pista la media en estrellas o la nota 1–100 (solo con 5
  valoraciones; si no, «–»); en la tabla de discografía del artista, la columna «Media» (y la media de la grilla) se cambia
  entre estrellas y 1–100 sin columna nueva, y con 1–100 ordena por la nota. El formato (`community-rating-format` en
  `localStorage`, por defecto estrellas) es el mismo en ambos listados; la opción de pistas se guarda aparte
  (`track-community-visible`). Datos: `getTrackCommunityRatings` y `community.score` de `ArtistDiscographyItem`.
- **Tarjetas de álbum y búsqueda** (`add-community-score-cards`): el riel «Mejor valorados» (Explorar, Inicio) y los resultados de
  búsqueda de álbumes (destacado, lista y tabla avanzada) muestran la media en estrellas o la nota 1–100 con el mismo
  formato compartido y su selector (encabezado del riel; sobre los resultados). El formato vive en un almacén externo
  (`useSyncExternalStore`) para que un selector actualice todas las cifras de la página. Datos: `getAlbumsCommunity`
  (`album-ratings.ts`), `community.score` en el resultado de búsqueda de álbumes. El riel sin encabezado de Inicio (cuenta
  nueva) sigue el formato guardado sin selector propio.
- La pestaña **Reseñas** (`/album/{id}/reviews`) muestra un **índice** compacto: título (o,
  sin título, un extracto del inicio del cuerpo), estrellas vigentes del autor, autor y
  fecha, ordenable por más recientes, mejor nota y peor nota (`?sort=recent|best|worst`).
  Debajo, el editor de la reseña propia.
- Cada reseña tiene **página propia** en `/review/{id}`. Desde el índice del álbum, esa URL
  se abre como **modal** (ruta interceptada) con anterior / siguiente en el orden activo;
  abrir, recargar o compartir la URL muestra la página completa.
- **Reseñas y comentarios no se mezclan**: las reseñas viven en su pestaña, los comentarios
  al pie de la página, fuera de las pestañas.

### La reseña y la valoración (cambio `fix-review-rating-sync`)

- **La reseña no guarda estrellas.** Muestra la valoración **vigente** de su autor: si la
  cambia, la reseña muestra la nueva sin tocar el texto; si la borra, la reseña se conserva
  sin estrellas. Una copia en la reseña crearía dos fuentes de verdad (3★ en la reseña, 5★ en
  el feed y el perfil).
- **El rating es requisito para crear una reseña, no para editarla.** Un autor que borró su
  valoración puede seguir editando el título y el cuerpo; para crear una reseña nueva sin
  valoración hace falta elegir estrellas (`REVIEW_REQUIRES_RATING` si no llegan).
- **Compositor y panel escriben el mismo rating.** El compositor solo envía `stars` mientras
  muestra el selector (no hay reseña ni valoración vigente); si el usuario valora en el panel
  "Tu relación" después de elegir estrellas en el compositor, publicar la reseña no pisa esa
  valoración ni su puntaje detallado. A su vez, el panel adopta la valoración que llega del
  servidor cuando cambia por una acción ajena (publicar una reseña con estrellas), salvo que
  haya una valoración propia guardándose.

## Comentarios

Texto libre, con un máximo implementado de 5000 caracteres y sin mínimo. A diferencia de la
valoración, un mismo usuario puede dejar **más de un** comentario sobre el mismo objetivo — no hay
reemplazo ni límite de cantidad.

Los comentarios publicados pueden editarse o borrarse únicamente por su autor. El borrado es
físico e irreversible, y las mutaciones requieren una sesión válida.

### Presentación (cambios `redesign-comment-box-phase1..3`)

La sección de comentarios es la misma en artista, álbum y canción (`Comments`), dentro del ancho de lectura
(`max-w-3xl`). Se rediseña en tres fases a partir de la auditoría del 2026-12-08 (mockups en
`mockups/comments-2026-12/`, dirección **A · Conversación**).

- **Fila del comentario (Fase 1, implementada).** Cada comentario es una fila sin tarjeta (`CommentRow`),
  separada por una línea fina: avatar (foto o iniciales; neutro para una cuenta desactivada), línea de autoría
  con el nombre enlazado, «Tú» en lo propio, el tema en artista y la fecha relativa en un `<time>`, el texto y
  **una sola fila de acciones**: like, «Responder»/«N respuestas» (raíces de artista, álbum y canción desde
  `add-album-song-comment-replies`; sin sesión, solo si hay respuestas), «Compartir» (raíces) y **«⋯»** con lo poco frecuente — Editar y Borrar en lo propio; Reportar y
  Bloquear en lo ajeno, más Suspender para moderadores. Sin sesión no hay «⋯». Borrar y bloquear confirman con
  el diálogo del sitio (`ConfirmDialog`), nunca con `window.confirm`; al borrar, el foco pasa a la fila
  siguiente o al encabezado. Los errores de editar, borrar, reportar, bloquear y suspender se muestran en la
  fila afectada. Las respuestas usan la misma fila en tamaño compacto, sin Compartir ni Responder. Con puntero
  grueso cada acción mide 44 px de alto. No hay marca «editado»: la tabla `comment` no guarda `updated_at`.
- **Formulario, invitación y estado vacío (Fase 2, implementada).** Con sesión, el formulario (`CommentComposer`)
  arranca plegado: el avatar de quien mira y un campo con una pregunta según la página («¿Qué le dirías a alguien
  que llega a {artista}?», «¿Qué te parece {título}?»). Abierto, el texto crece de 3 a 12 líneas; la barra lleva el
  tema en artista (pastillas como grupo de opciones, navegables con flechas), el contador `n / 5000` (destacado y
  anunciado desde 4500), «Cancelar» y «Publicar», y debajo un enlace a las Directrices. `Ctrl/⌘+Enter` publica;
  `Escape` o «Cancelar» pliegan y, con texto escrito, piden confirmación con `ConfirmDialog`. Un error al publicar
  queda dentro del formulario sin perder el texto. Al publicar, el comentario aparece primero con el foco y se
  anuncia «Comentario publicado». Sin sesión hay **una sola invitación** (`CommentsInvite`), «Únete a la
  conversación», con «Iniciar sesión» y «Crear cuenta»: arriba de la lista o, sin comentarios, en el lugar del
  estado vacío. Ambas acciones llevan la intención `comentar=<tipo>:<uuid>` (ADR 0076): al autenticarse, la
  persona vuelve a la página con `#comentar`, que abre y enfoca el formulario. Con sesión y sin comentarios, un
  título y una línea invitan a escribir el primero; en artista, los cuatro temas con su descripción son atajos que
  abren el formulario con ese tema, y los chips de filtro se ocultan mientras el filtro sea «Todos».
- **Datos (Fase 3, implementada).** El listado trae el total de raíces visibles y, en artista, el conteo por
  tema: el título dice «Comentarios · N» y cada chip su cifra, que se mantienen al publicar, borrar o bloquear.
  Con 2 o más comentarios, «Recientes · Más apreciados» ordena la lista; «Más apreciados» cuenta likes solo desde
  3 (el umbral en que se muestran) y deja el resto por fecha, combinado con el tema y «Cargar más». Bajo la franja
  «Comunidad» de álbum y canción, «N comentarios» enlaza a la sección (`#comentarios`) y basta para que el bloque se
  dibuje. En álbum y canción, la valoración del autor aparece junto a su nombre solo si ya es pública (reseña visible,
  o destacada o compartida con perfil público), igual para todo visitante; nunca en artista ni en respuestas.

## Idioma de reseñas y comentarios (cambio `add-content-language`)

Conviven en cualquier idioma, sin filtro ni traducción. El servidor detecta el idioma al publicar y al editar; con menos de 20 letras o 4 palabras, o si
el resultado no es fiable, queda sin idioma. Los títulos citados se descuentan antes de detectar. El formulario de reseña tiene «Idioma de la reseña»,
en «Detectar automáticamente» por defecto; un idioma elegido se conserva. En un comentario no se puede corregir a mano. La fila de comentario, el índice
de reseñas y las páginas de una reseña y de un comentario nombran el idioma («português») solo si difiere del de la interfaz.

Lo publicado antes se rellena con `scripts/backfill-content-language.ts` (`--dry-run` para ver los conteos), que no cambia la fecha de edición.

## Valoraciones (antes «Mis valoraciones») (cambio `add-my-ratings-library`)

Página propia `/me/ratings` con las valoraciones de álbumes y canciones del usuario en sesión.
Solo el dueño ve su biblioteca; no existe ruta pública equivalente.

- **Orden** por mejor nota (default), peor nota, más reciente o título. En ambos sentidos de
  nota, dentro de las mismas estrellas, las valoraciones sin puntaje detallado van **después**
  de las que lo tienen, sin imputarles ningún valor; el desempate final es por fecha de
  actualización descendente.
- **Filtros** combinables por estrellas (½–5), tipo (álbum o canción), año de salida, década y
  una búsqueda de texto (título o artista principal). El tipo se filtra desde los segmentos; año,
  década, estrellas y agrupación viven en el panel «Filtros» (ver "Barra única y panel «Filtros»" abajo).
  El año de una canción es el menor `first_release_year` de los álbumes donde aparece; una
  canción sin año queda fuera de los filtros de año y década. El selector de año ofrece solo
  los años con valoraciones (facetas). Filtrar por año con orden "mejor nota" da el ranking
  de ese año (con "Sin agrupar").
- **Modos de visualización** (cambios `add-ratings-view-modes` y `redesign-ratings-score-phase3`). Dos
  modos: **Muro** (pared de carátulas, por defecto) y **Lista** (filas con la Ficha y la regla de la banda),
  elegidos con un conmutador que muestra el nombre de cada modo desde `md` (debajo, solo el icono, con el
  nombre para lectores de pantalla y como `title`). La preferencia vive en `localStorage`
  (`music-platform:rating-view-mode`), no en la URL; un valor de la versión de tres modos se traduce al
  leerlo y se reescribe en la misma clave (`graphic` → Muro; `detailed` e `index` → Lista). Hasta leerla,
  el listado es un marcador neutro (no se pinta el modo por defecto para saltar después al guardado) y los
  dos modos comparten el mismo ancho de contenedor (`max-w-6xl`, definido en la página), con el título
  alineado al contenido (cambio `refine-ratings-page-phase1`).
- **Muro con la Ficha del puntaje** (cambios `redesign-ratings-views` y
  `redesign-ratings-score-phase1`). En el modo Muro cada carátula lleva en la esquina inferior
  izquierda la **Ficha**: un cuadro de 52 px (44 px bajo `sm`) con el número grande y `/100`, con el
  fondo de su nivel y el número en tinta (contraste ≥ 4,5:1). Sin puntaje, la Ficha es una marca
  punteada del color del nivel de sus estrellas con «afinar» y la banda que permiten (`86–90`); nunca
  un número derivado. La Ficha es un botón hermano del enlace de la carátula, así que cada entrada
  tiene dos paradas de teclado: con puntaje abre el diálogo de puntaje; sin puntaje abre **en el
  lugar** un selector no modal con las cifras de la banda (de 5 a 20) (Escape o un clic fuera lo cierran y el
  foco vuelve a la Ficha; «Más opciones» abre el diálogo completo). Elegir guarda estrellas y puntaje
  y actualiza la entrada sin reordenar; si falla, avisa con `role="alert"` y no cambia nada. Debajo,
  la leyenda: título, detalle (artista, tipo y año según la agrupación), estrellas y el nombre del
  nivel cuando hay puntaje. La etiqueta accesible del enlace lleva título, artista, tipo, estrellas,
  puntaje y nivel. La grilla tiene hasta seis columnas (2 → 3 → 4 → 5 → 6) y las seis primeras carátulas
  se cargan con prioridad. La lógica de la Ficha y del selector la comparten Muro y Lista
  (`useInPlaceTuning`, en `use-rating-row.ts`).
- **Lista con la Ficha y la regla de la banda** (cambio `redesign-ratings-score-phase3`; reemplaza a
  Detallada e Índice). Una lista ordenada (`<ol>`) con filas separadas por una línea fina. Cada fila: el
  **número de posición** dentro de su sección, solo con el orden «Mejor nota» (lo único que la vuelve un
  ranking) y solo desde `sm`, decorativo porque la lista ya anuncia la posición; la carátula (48 px, 44 en
  teléfono), enlazada sin ser parada de tabulación; el título enlazado y, debajo, artista, tipo y año según
  la agrupación; las **estrellas editables** desde `sm` (`useStarsEdit`); y a la derecha la misma **Ficha**
  del muro, con el nombre del nivel y una **mini regla** (`ScoreBandRuler`) con una marca por cifra de
  la banda de sus estrellas (de 5 a 20): las anteriores al puntaje en el color del nivel atenuado, la del puntaje en el
  color pleno y más alta, las siguientes en gris; sin puntaje, todas en gris. La regla es decorativa
  (`aria-hidden`). Sin puntaje, la Ficha abre el mismo selector del muro, pero debajo y hacia la izquierda (la
  Ficha está en el borde derecho de la fila; encima de la primera fila quedaría bajo la cabecera). En el
  teléfono la fila queda en carátula, título (con las estrellas de solo lectura en el detalle) y Ficha.
- **Agrupación.** El selector "Agrupar" ofrece "Por tipo" (default; secciones Álbumes → Canciones
  con contador, tomado de `counts`), "Por artista" y "Sin agrupar" (lista única). "Por artista"
  hace una sección por artista principal acreditado (encabezado enlazado a su página; con contador
  solo cuando ya están cargadas todas las valoraciones, porque antes una sección puede quedar cortada
  entre páginas y el servidor no devuelve totales por artista) y la subdivide en Álbumes y Canciones
  para distinguirlos; una línea explica el orden (artistas de la A a la Z); lo que no tiene artista va al final en "Sin artista". Los artistas no se valoran,
  así que el filtro de tipo sigue siendo solo álbum/canción y no hay conteo de artistas.
- **Sin datos repetidos.** Bajo "Por artista" las entradas no repiten el artista ni el tipo (ya los
  dicen el encabezado y el subencabezado); bajo "Por tipo" omiten el tipo; con "Sin agrupar"
  muestran ambos. El año siempre se muestra y la etiqueta accesible de la carátula no cambia.
- **Contadores honestos.** Con búsqueda o filtros de tipo, estrellas, año o década la cabecera cuenta
  resultados ("3 resultados", "Ningún resultado") en vez de "Sin valoraciones" (que queda para la
  biblioteca vacía); solo ordenar o agrupar no cambia la etiqueta. Con filtros sin resultados hay un
  único "Limpiar filtros" (el del estado vacío) y el conmutador de modo sigue visible.
- **Áreas táctiles.** Con puntero grueso (`pointer: coarse`) las estrellas editables (48 × 44 px por
  estrella, mitades de 24 px), el conmutador de modo, los botones de puntaje, los segmentos de tipo, el
  botón «Filtros», el contador «sin afinar» y las cifras de la bandeja llegan a 44 px de alto; con ratón
  conservan su tamaño compacto.
- **Selectores con nombre visible.** Cada selector de la barra y del panel (Ordenar, Año, Década, Estrellas, Agrupar)
  muestra su nombre sobre el control (`FilterSelect` con `label`, opcional y aditivo), para que un
  "Todos" no dependa de abrir el menú.
- **«Tu escala»** (cambio `redesign-ratings-score-phase2`; reemplaza al promedio de estrellas y al
  histograma de `redesign-ratings-header-toolbar`). Bajo el título, el total y el desglose por tipo, y un
  bloque que describe el conjunto visible (todos los filtros, de `facets.scale`): el **puntaje medio** en
  el color de su nivel con `/100`, la mediana y el rango; una **regla 1–100** pintada por los siete niveles,
  con una marca por valor usado (más alta cuantas más valoraciones lo tienen) y una línea en la media; la
  **leyenda** de niveles de Muy bajo a Muy alto con su cantidad (atenuada en 0; las sin puntaje cuentan en
  el nivel de su banda de estrellas); y el contador **«N sin afinar»**, que abre la bandeja y le pasa el
  foco. Con filtros que reducen el conjunto lleva el subtítulo «De estos resultados»; sin puntajes dice
  «Aún sin puntajes». La regla es decorativa (`aria-hidden`): la leyenda y el texto de la media llevan
  los mismos datos para lectores de pantalla. Con la biblioteca vacía no se muestra; con filtros sin
  resultados queda solo la fila de contadores. Media y mediana se derivan en el cliente (`scale-summary`).
- **Barra única y panel «Filtros»** (cambio `redesign-ratings-score-phase2`). Una fila con el buscador,
  los segmentos de tipo, Ordenar, el botón **«Filtros»** y el conmutador de modo. «Filtros» despliega en
  el flujo un panel con Año, Década, **Estrellas** (Todas y de 5 a ½, cada una con su cantidad de
  `facets.stars`; deshabilitada en 0 salvo la activa) y Agrupar; el botón lleva `aria-expanded`, la
  cantidad de filtros activos del panel («Filtros · 2») y se destaca con el panel abierto o con filtros.
  El panel arranca abierto si la página carga con alguno de sus filtros (un enlace con `?stars=`). Hay
  un solo «Limpiar filtros» visible: dentro del panel abierto, junto al botón con el panel cerrado, y
  ninguno cuando el estado vacío filtrado ya ofrece el suyo.
- **Bandeja «Por afinar»** (cambio `redesign-ratings-score-phase2`). Entre «Tu escala» y la barra, una
  sección plegable, cerrada por defecto y oculta cuando no hay nada sin afinar en el conjunto visible.
  Cerrada no pide nada; al abrirse pide las seis sin puntaje con más estrellas (`untuned=true`, orden
  «mejor nota», con los filtros vigentes). Cada tarjeta lleva carátula, título y artista enlazados,
  estrellas y las diez cifras de la banda de sus estrellas. Elegir una guarda estrellas y puntaje, saca la
  tarjeta, actualiza la Ficha del muro (si está cargada) y «Tu escala» sin reordenar, lo anuncia
  («Puntaje guardado: 58») y trae la siguiente; el foco pasa a la primera cifra de la tarjeta que ocupa su
  lugar o, si no queda ninguna, al encabezado de la bandeja, que dice «Todo afinado». Si guardar falla,
  la tarjeta queda con el aviso y nada cambia.
- **Tipo en segmentos.** El filtro de tipo es un control segmentado `Todo · Álbumes · Canciones` con la
  cantidad de cada uno, junto al buscador (reemplaza al selector "Tipo"). El segmento activo no se
  desactiva al pulsarlo; para volver a todos se elige "Todo".
- **Facetas al día.** Las facetas de estrellas, tipo y escala vienen con cada consulta y, al cambiar las
  estrellas o el puntaje de una fila, afinar desde la bandeja o borrar una nota, se ajustan en el lugar
  (`adjustFacets`) sin recargar ni reordenar la lista.
- **Marca de tipo en la pared.** Cada carátula lleva una marca fija — disco para álbum, nota
  musical para canción — y la línea de detalle de la leyenda dice "Álbum · 1987"; la etiqueta accesible
  incluye el tipo.
- **Edición.** El diálogo de puntaje (`RatingDetailDialog`) es único, elevado a la lista, y se abre
  desde la Ficha en los dos modos para afinar, destacar o borrar. En la Lista, desde `sm`, la
  fila además permite cambiar las estrellas inline. Cambiar estrellas conserva el puntaje
  solo si sigue coherente; si no, se guarda sin puntaje y se avisa; si el guardado falla, la fila
  conserva las estrellas y muestra el aviso de error. Tras editar, la entrada se
  actualiza en el lugar sin reordenarse hasta cambiar el orden o filtros; borrar baja el total
  y el contador de su tipo.
- **Marca "Sin afinar".** En los dos modos, una entrada sin puntaje se reconoce por la Ficha punteada
  con «afinar» y la banda (nunca un número derivado ni un guion), que abre el selector en el lugar; no
  muestra nombre de nivel y, en la Lista, su mini regla va entera en gris.
- **Privacidad.** El puntaje sigue siendo del dueño y de las destacadas; los seguidores
  aprobados ven estrellas solo donde ya se ven.
- **Excepción del tooltip de la discografía.** En la columna "Tú" de la discografía, el
  tooltip y el texto accesible de la nota propia incluyen el puntaje (`Tu nota: 4,5 · 86/100`)
  cuando existe; lo visible sigue siendo `★ 4,5`.

## Fuera de alcance pendiente

- ¿Moderación o reporte de comentarios? Fuera de alcance de este documento — ver
  `04-riesgos.md` si se agrega como riesgo al planificar Fase 4.

## Fuera de alcance de este documento

El diario de escucha (`listening-diary-and-ratings.md`) y el feed de actividad
(`activity-feed.md`) construyen sobre este núcleo pero no lo modifican.
