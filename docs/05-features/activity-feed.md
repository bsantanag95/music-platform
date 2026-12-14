# Feed de actividad — "qué está escuchando" tu círculo

**Fase:** 5 (roadmap). **Estado:** ✅ Feed implementado con escuchas, favoritos, eventos de
listas (cambio `add-favorites-and-lists`), ratings vigentes y comentarios (cambio
`add-ratings-comments-feed`). Presentación de `/me/feed` rediseñada por peso de contenido
en `redesign-feed` — ver "Presentación de `/me/feed`" más abajo. `/me/feed` gana búsqueda
y filtros combinables (tipo, autor, texto) y la prosa pasa de panel a cita en
`add-feed-filters`. `rework-feed-tiers` reemplaza el criterio binario "con texto / sola
presencia" por una **jerarquía de 4 tiers** y suma las **reseñas de álbum** como sexta
fuente (acción expresiva de nivel 1) — ver "Jerarquía de presentación" más abajo.
`add-feed-kind-differentiation` suma un glifo por tipo, un tratamiento propio para la
reseña, activa "seguir a un usuario" (tier 4) como séptima fuente —retirándolo de la franja
de eventos ambiente— y hace que agregar un ítem a una lista existente cuente como
actualización de esa lista. `add-artist-follow-feed-entry` hace lo mismo con "seguir a un
artista" (octava fuente), que también deja de ser exclusiva de la franja de eventos
ambiente. `add-feed-artist-link` enlaza el nombre del artista acreditado de un álbum o
canción a su página. `add-feed-album-sweep` (rediseñado en `widen-feed-album-grouping`)
extiende la agrupación por tipo a un tramo de escuchas/favoritos/valoraciones del mismo
álbum con `kind` alternado, aunque no sean consecutivas del mismo tipo en la lista cruda.
`expand-feed-coverage` (2026-10-06) suma las altas de **colección física** y de **"En tu
búsqueda"** (wishlist) y los **Caminos** (en la interfaz, «listas para completar») creados y completados como fuentes nuevas, muestra el
**puntaje detallado** (`86/100`) en el feed, **fusiona** valoración + reseña + comentario
contiguos sobre el mismo objetivo en una sola fila y retira la franja de eventos ambiente.

## Qué es

La función inspirada en el "qué estás escuchando" de MSN (`00-product/vision.md`): ver en
tiempo casi real lo que las personas que seguís están registrando, valorando o
comentando. Es la pieza central de la diferenciación frente a Spotify/Apple Music, cuya
capa social es mínima.

## Feed — doce fuentes (add-diary-social-surfaces + add-favorites-and-lists + add-ratings-comments-feed + rework-feed-tiers + add-feed-kind-differentiation + add-artist-follow-feed-entry + expand-feed-coverage)

El feed muestra las actividades de los usuarios seguidos (relación `accepted`) que sean
visibles para el lector, en orden cronológico descendente con paginación. Se implementa como
`GET /api/me/feed` y se visualiza en `/<locale>/me/feed`.

### Tipos de actividad

- **Escucha** (`kind: "listen"`): entrada del diario, con contexto, reacción y audiencia.
- **Favorito** (`kind: "favorite"`): marca de favorito sobre artista/álbum/canción.
- **Evento de lista** (`kind: "list"`): creación (`event: "created"`) o actualización —de
  metadatos (título, descripción, audiencia) **o de agregar un ítem** a una lista existente
  (`add-feed-kind-differentiation`; `addItemToList` toca `updated_at` cuando insertó de
  verdad)— (`event: "updated"`, con fecha `updated_at`). Nunca un evento por ítem: agregar
  varios seguidos sigue refrescando la misma entrada vigente. Quitar un ítem no genera
  evento.
- **Rating** (`kind: "rating"`): valoración **vigente** de un usuario sobre un objetivo. Un
  cambio de valoración reemplaza la entrada anterior (no se muestra historial); la fecha
  mostrada es la de `updated_at`.
- **Comentario** (`kind: "comment"`): cada comentario genera su propia entrada — un usuario
  puede tener varias entradas de comentario sobre el mismo objetivo. Los comentarios **de artista**
  traen su `topic` (`start` · `albums` · `songs` · `general`, cambio `add-artist-comment-topics`) y se
  muestran como etiqueta junto al verbo; en álbum y canción `topic` es `null`. Lo mismo vale para la
  actividad de la comunidad. **Las respuestas** a un comentario (`add-comment-replies`, ADR 0030) **no generan
  entrada propia**: el feed, la actividad de la comunidad y el rastro propio muestran solo comentarios raíz.
- **Reseña** (`kind: "review"`): reseña de álbum (`add-album-review` — una por usuario y
  álbum, editable en el lugar). Espeja a `comment`: sin columna de audiencia (pública en
  catálogo, filtrada por visibilidad de perfil), ordenada por `updated_at` y con esa fecha
  en la entrada. Trae `title` (opcional) además del `body`. Una edición no genera una
  segunda entrada — la misma fila se refecha.
- **Seguir a un usuario** (`kind: "follow"`, `add-feed-kind-differentiation`): **tier 4**,
  activo en la línea de tiempo principal — antes solo existía como resumen agrupado en la
  franja de eventos ambiente (ver más abajo), de donde se retiró para no mostrar el mismo
  hecho dos veces en `/me/feed`. Sin objetivo de catálogo: el payload trae `followedUser`
  (la persona seguida) en vez de `target`. Visible solo si esa persona tiene perfil público
  o el lector ya la sigue con relación aceptada; nunca si el objetivo es el propio lector;
  sujeto a bloqueo en cualquier dirección entre lector↔autor y lector↔objetivo. Fecha =
  `updated_at` de la relación (momento de aceptación, no de la solicitud). Sin concepto de
  edición: si la relación deja de existir, la entrada desaparece.
- **Seguir a un artista** (`kind: "follow-artist"`, `add-artist-follow-feed-entry`): **tier
  4**, mismo tratamiento inline que "seguir a un usuario" — antes solo existía como resumen
  agrupado en la franja de eventos ambiente, de donde se retiró. Sin objetivo de catálogo:
  el payload trae `artist` (`id`/`name`) en vez de `target`. A diferencia de "seguir a un
  usuario", **no hay regla de visibilidad adicional** — un artista no tiene perfil privado,
  así que solo se excluye por bloqueo lector↔autor. Fecha = `created_at` del seguimiento (no
  hay estado `pending`/`accepted` para un follow de artista). Sin concepto de edición: si el
  seguimiento deja de existir, la entrada desaparece.
- **Alta en la colección física** (`kind: "collection"`, `expand-feed-coverage`): una entrada
  por copia agregada (`collection_entry`, `created_at`), con el álbum como `target`, el
  `format` y la audiencia propia de la entrada (solo `followers`/`public`). La nota **no**
  viaja (es nota de inventario). Editar la copia no genera otra entrada; borrarla o pasarla a
  `private` la retira. Antes vivía solo en la franja de eventos ambiente, ya retirada.
- **Alta en "En tu búsqueda"** (`kind: "wanted"`, `expand-feed-coverage`): igual que la
  colección sobre `wanted_entry`, con `format` nullable ("cualquier formato"). La wishlist ganó
  columna `audience` en la migración `0061`: las entradas anteriores quedaron `private`, así
  que no aparecen; las nuevas nacen con la audiencia por defecto del usuario (o `followers`).
- **Camino** (`kind: "camino"`, `expand-feed-coverage`): `event: "created"` con la fecha de
  creación del Camino (`user_list.kind = 'custom_journey'`; editar o archivar no genera
  evento) y `event: "completed"`, **derivado en lectura** sin tabla de eventos: completo =
  al menos un álbum y todos con una escucha del dueño (mismo criterio que la página del
  Camino, `countsByListId`); la fecha es el instante en que quedó cubierto el último álbum —
  `max(greatest(alta del álbum, primera escucha del dueño))`, `CAMINO_COMPLETED_AT_SQL`. Si
  deja de estar completo (álbum nuevo sin escuchar, escucha borrada) la entrada desaparece.
  Ambos eventos exigen audiencia `followers`/`public`, `moderation_status = 'visible'` y no
  archivado. El payload trae `camino: { id, title, albumCount }` y enlaza a
  `/users/[username]/caminos/[id]`. **No entran** el trackeo de un Camino o lista ajena (es
  privado de quien trackea: el dueño no se entera) ni los Recorridos de artista (nacen
  siempre `private` y no tienen lectura ajena).

La composición se calcula **bajo demanda** uniendo las doce fuentes (el Camino aporta dos
queries, creado y completado) (no hay tabla de eventos
materializada), ordenando por fecha descendente con desempate por id. La paginación es **por cursor**
(`fix-db-high-priority`): cada fuente lee `pageSize + 1` filas anteriores al cursor `(fecha, id)`, con la fecha en
microsegundos, y la fusión en memoria usa la misma clave; el `nextCursor` de la respuesta es la posición de la última
entrada devuelta. Así ninguna página pierde entradas aunque una sola fuente tenga más que una página (con `page` y
`pageSize + 1` por fuente sin desplazamiento, desde la página 2 se perdían). La fuente de listas ordena por `updated_at`,
la misma fecha que muestra la entrada. Materialización y deduplicación se evalúan con volumen real.

### Reglas de visibilidad

La matriz de visibilidad (`audiencesForProfile`, ahora compartida en
`src/services/social/visibility.ts`) determina qué actividades ve el lector:
- Bloqueo en cualquier dirección → nada.
- Dueño → todas.
- Perfil privado y no seguidor aprobado → nada (ni las públicas).
- Seguidor aprobado → `public` + `followers`.
- Resto → solo `public`.

El feed aplica esta lógica filtrando `user_id IN (seguidos aceptados)` +
`audience IN (followers, public)` + `NOT EXISTS` defensivo sobre `user_block` para cada fuente
que tiene audiencia propia (escucha, favorito, lista, colección, wishlist, Camino). Las
listas y los Caminos además excluyen los ocultos por moderación.

`rating`, `comment` y `review` **no tienen columna de audiencia** (a diferencia de las otras
tres fuentes): en la vista de catálogo son siempre públicos. Para el feed se tratan como
audiencia `public` implícita, filtrados solo por `user_id IN (seguidos aceptados)` +
bloqueo. Un perfil privado sin relación aceptada no aparece en `authorIds`, así que sus
reseñas nunca entran al feed. Como `audiencesForProfile` siempre incluye `"public"` cuando la relación es
`following` (aceptada), pertenecer a los seguidos ya equivale a tener permiso para ver esa
actividad — no hace falta una audiencia explícita. Ver `design.md` del cambio
`add-ratings-comments-feed`.

### Pendiente para v2+

- Deduplicación de eventos (un usuario que registra escucha + cambia rating en la misma sesión).
  El caso de reseña + valoración (`rework-feed-tiers`, OQ2) quedó resuelto en la presentación
  por la fila fusionada de opinión (`expand-feed-coverage`), solo cuando son contiguas.
- Recorridos de artista en el feed: requieren audiencia propia y una lectura ajena de
  Recorridos, que hoy no existen (`expand-feed-coverage`, Open Questions).
- ~~Notificaciones "Ana te empezó a seguir"~~ — resuelto por `add-notifications-core`: la fuente
  "seguir a un usuario" del feed principal sigue omitiendo a propósito los eventos cuyo objetivo
  es el propio lector, pero ese caso ya tiene superficie propia en la bandeja de notificaciones
  (`new_follower`, agrupado por día). Ver [`notifications.md`](./notifications.md).
- Suprimir o colapsar en el listado cronológico las entradas individuales que ya alimentan
  una convergencia de la red (`add-network-convergence`, OQ2 — hoy el panel es aditivo).
- Ponderar los tipos de interacción de la convergencia entre sí (reseña > registro) —
  `add-network-convergence` los cuenta por igual en Fase 1 (D9: "pendiente de afinar").
- Materializar el feed como tabla de eventos si el volumen lo justifica.
- Audiencia por actividad para rating/comment (alineado con el diseño maestro de Fase 5,
  fuera de alcance de `add-ratings-comments-feed` por requerir migración de esquema).

## Presentación de `/me/feed` (`redesign-feed`)

El feed dejó de renderizar sus cinco tipos con la misma tarjeta (`FeedEntryCard`). Las
**listas verticales cronológicas de entradas de feed** —`/me/feed` (`FeedList`), el
preview de feed de seguidos de Inicio (`FeedPreview`) y el rastro reciente del propio
usuario (`RecentSelfActivity`)— usan `FeedActivityList`
(`src/components/feed/FeedActivityList.tsx`).

### Anatomía de fila

De izquierda a derecha: **celda fija ~44px** (carátula del objetivo, o el disco de
vinilo `DiscPlaceholder` si no hay arte — nunca deja hueco) · **línea de metadato mono**
`autor · verbo · audiencia` con la fecha relativa a la derecha · **título del objetivo**
en `font-display` como ancla de la fila (subrayado sutil persistente para leerse como
enlace sin depender del `:hover`) · **artista** debajo del título (álbum y canción),
**enlazado a su página** (`add-feed-artist-link`; un objetivo de tipo artista no duplica
el enlace, el título ya apunta ahí) · la **sustancia** de la fila.

### Jerarquía de presentación — 4 tiers (`rework-feed-tiers`)

`feedEntryTier(entry): 1 | 2 | 3 | 4` (`src/components/feed/feed-entry-tier.ts`) reemplaza
el criterio binario anterior. El tier depende del **tipo y del objetivo** — el mismo rating
pesa distinto sobre un álbum que sobre una canción:

| Tier | Qué | Tratamiento |
|---|---|---|
| **1 Expresivo** | comentario · reseña · escucha con nota · evento de lista · evento de Camino · fila fusionada de opinión | cita (`ProsePanel`) para las que tienen prosa; fila de título para el evento de lista y el de Camino. Nunca se colapsa; corta cualquier corrida. |
| **2 Señal de opinión** | rating de **álbum** · favorito de **álbum** | fila con carátula + marca de opinión; se colapsa en corridas de 3+. |
| **3 Presencia cotidiana** | rating de canción · favorito de canción/artista · escucha sin nota · reacción · **alta de colección** · **alta de wishlist** | fila mínima de baseline (colección y wishlist con la carátula del álbum y el formato junto al verbo); se colapsa en corridas de 3+. |
| **4 Ambiente** | **seguir usuario** · **seguir artista** | fila mínima sin celda ni objetivo de catálogo, se colapsan en corridas de 3+ igual que tier 2/3 (sin mezclarse entre sí). |

- La regla de qué se renderiza como cita vive en `isFeedEntryQuote` (mismo módulo): tier 1
  con prosa (comentario, reseña, escucha con nota).
- Dentro de la cita, el **tono** se distingue por tipo, no por caja: una **nota de escucha**
  (`variant="impression"`) va en cursiva y entre comillas — la misma voz personal que su
  equivalente en el diario. Un **comentario** y una **reseña** (`variant="comment"`) van en
  redonda y sin comillas: crítica, opinión o contenido en sí mismo, no una impresión
  sentida.
- **Glifo por tipo** (`add-feed-kind-differentiation`): cada `kind` muestra un ícono mono de
  14px junto al verbo de la línea de metadato (`FeedKindIcons.tsx`, misma familia visual que
  los íconos de reacción de escucha) — siempre acompañado del texto, nunca la única señal.
  El rating queda exento: sus estrellas ya cumplen ese rol. "Seguir a un usuario" y "seguir a
  un artista" comparten el mismo glifo (`add-artist-follow-feed-entry`): es la misma acción,
  distinta solo en el objetivo y el verbo.
- **La reseña gana identidad propia**: ya no lleva su `title` como sufijo del verbo
  (`Reseñó · «título»`); en cambio muestra un rótulo "Reseña" en **petróleo** (segundo
  acento del sistema, antes sin usar en el feed), su `title` (cuando existe) como titular
  en `font-display`, y un borde izquierdo en petróleo en vez del hairline neutro de una cita
  común — mismo trato editorial que ya recibía una lista oficial en `/lists`. Es el primer
  uso reservado de petróleo en el feed; no se suma a otros tipos sin una decisión explícita.

Alinea con `product_philosophy.md`: el Principio 1 (registrar una escucha no requiere
juicio, bajo contenido) y el Principio 4 (las reseñas son contenido). El tratamiento de
cita se lo gana lo que está **escrito**.

### Rating — fila de estrellas

Un rating se renderiza con `StarRatingValue` (`src/components/social/StarRatingValue.tsx`):
la fila de cinco estrellas de `rating-display` junto al **puntaje detallado** (`86/100`) cuando
el autor lo puso o, si no, el número de estrellas (`4,5`) — nunca ambos. En la corrida plegada
la forma compacta conserva la estrella: `★ 86/100` o `★ 4,5`. La etiqueta accesible incluye el
puntaje ("4,5 de 5 estrellas, 86 de 100"). `expand-feed-coverage` (2026-10-06) revirtió para el
feed la decisión D7 de `define-detailed-score` (que lo ocultaba por ser una superficie densa y
de otras personas): el /100 gana relevancia social. Aplica también al rastro propio de Inicio,
que comparte el componente; las reseñas del perfil siguen sin puntaje. El relleno de las
estrellas es el único uso de ámbar en reposo del feed (Regla de Rareza). `role="img"` +
`aria-label` legible; los glifos y el número van `aria-hidden`. Es la misma representación que en
el resto de las superficies (ver `ratings-and-reviews.md`, sección "Representación de la nota").

### Agrupación por tier

`groupFeedRuns` (`src/components/feed/feed-grouping.ts`) pliega **3+ entradas consecutivas
del mismo `kind` y del mismo autor** en una fila. Salvo valoraciones y favoritos, también tienen
que ser del **mismo tier** (2, 3 o 4). La fila dice `autor · registró N escuchas` (o `marcó N
favoritos`, `siguió a N personas` desde `add-feed-kind-differentiation`, o `empezó a seguir a N
artistas` desde `add-artist-follow-feed-entry`) + hasta 4 títulos, personas o artistas enlazados
+ "y M más" (→ perfil del autor).

**Valoraciones y favoritos mezclan tiers** (`group-mixed-feed-runs`): una racha de valoraciones de
álbum (tier 2), canción y artista (tier 3) es una sola corrida, y lo mismo los favoritos. Antes
"canción, canción, álbum" quedaba en tres filas sueltas porque ningún tramo llegaba a 3. La fila de
valoraciones **desglosa por tipo de objetivo**, de mayor a menor y unido con `Intl.ListFormat`:
`valoró 2 canciones y 1 disco`, `valoró 1 disco, 1 canción y 1 artista`, `valoró 3 discos` con un
solo tipo. Antes todo grupo que no era de álbumes decía "canciones", también los de artistas. La de
favoritos conserva `marcó N favoritos`. El `FeedEntryGroup` lleva el tier más alto de sus entradas
(`tier: 2 | 3 | 4`). Siguen sin mezclarse una racha de "seguir usuario" con una de "seguir artista"
(mismo tier 4, distinto `kind`), una de colección con una de wishlist, y valoraciones con favoritos.
Una corrida tampoco absorbe una valoración que abre una fila fusionada de opinión (valoración + reseña
o comentario del mismo objetivo): esa valoración se queda en su fila. Toda entrada tier 1
(comentario, reseña, nota de escucha, evento de lista o de Camino) corta la corrida. Corre en el cliente sobre el array acumulado, así que también
colapsa a través de un "Cargar más".

### Fila fusionada de opinión (`expand-feed-coverage`)

Antes de cualquier otra agrupación, `groupFeedRuns` fusiona una valoración, una reseña y/o un
comentario **estrictamente contiguos**, del **mismo autor** y sobre el **mismo objetivo**
(tipo + id), en una `FeedOpinionRow` — a lo sumo uno de cada tipo (un segundo comentario
queda como fila propia). La fila lleva un verbo compuesto ("Valoró y reseñó", "Valoró,
reseñó y comentó"…), las estrellas con el puntaje, la reseña (titular + cita en petróleo) y
el comentario como cita; la fecha es la más reciente. Es tier 1 (siempre incluye prosa: una
valoración no se repite por objetivo). Solo presentación: el contrato de `/api/me/feed`, el
filtro por tipo y la paginación no cambian, y no se reordena nada — si la actividad de otra
persona se interpone, las filas quedan separadas.

### Pico de rotación (`add-feed-rotation-peak`)

Cuando una corrida colapsada de **escuchas sin nota es toda del mismo objetivo**, y ese
objetivo acumula suficientes registros en los **últimos 7 días**, la fila plegada se
presenta como un **pico de rotación** —`autor · En rotación · N registros esta semana`, con
el título enlazado debajo— en vez de la fila genérica "registró N escuchas" con la lista de
títulos (todos iguales). `groupFeedRuns` recibe un `now` (el `useNow()` estable del
componente) y, tras aislar la corrida, emite un `FeedRotationPeak` si:

- el objetivo común es una **canción** con **≥ 3** registros en ventana, o
- el objetivo común es un **álbum** con **≥ 2** registros en ventana — un pico de álbum
  puede formarse a partir de una corrida de solo 2 entradas, por debajo del mínimo de
  plegado genérico (repetir un disco completo dos veces en una semana ya es la señal).

Un objetivo **artista** nunca produce pico (demasiado grueso para "en rotación", igual
criterio que `profile-in-rotation`). El pico respeta las mismas reglas de corte que una
corrida (tier 1, otro objetivo u otro autor la cortan) y solo lee entradas consecutivas de
la página cargada — puede *subestimar* la rotación real. Tono cultural: sin fuego, sin
"racha", sin "¡N veces!"; la única métrica es la cuenta de la semana.

Es el hermano a **7 días** de la sección **"En rotación" del perfil** (`profile-in-rotation`,
30 días): la del perfil es el cálculo fiel de ventana sobre todo el diario; la del feed es
la lectura en contexto de una racha evidente en el flujo de actividad. Mismo vocabulario,
distinta escala.

### Barrido de álbum: agrupación por tipo no contigua (`add-feed-album-sweep`, rediseñado en `widen-feed-album-grouping`)

Valorar (o escuchar y valorar) varias canciones del mismo álbum en poco tiempo generaba
hasta una fila por canción — y si el flujo alternaba escucha/valoración canción por canción,
la agrupación por tipo ni siquiera podía colapsarlas (exige el mismo `kind` en toda la
corrida). Una primera versión (`add-feed-album-sweep`) probó sintetizar todo el tramo en una
única fila "Álbum completo · N canciones", con un umbral combinado entre valoración y
favorito — verificado en uso real, resultó frágil (el umbral cruzado casi nunca se alcanzaba)
y menos informativo que las filas de grupo por tipo que el feed ya usa en todos lados.
`widen-feed-album-grouping` lo reemplazó: en vez de una fila nueva, **extiende la agrupación
por tipo ya existente** (`FeedEntryGroup`/`GroupRow`) para que tolere entradas no contiguas
dentro de un mismo álbum.

`groupFeedRuns` acota primero el **tramo de álbum**: la corrida más larga de escuchas,
favoritos y/o valoraciones consecutivas del mismo autor sobre canciones del **mismo álbum**,
con el `kind` alternando libremente. `albumWindowRows` reparte ese tramo en **hasta un grupo
por tipo** (rating/favorite/listen), y cada bucket que alcanza `GROUP_MIN` (3) se pliega con
la misma fila de grupo genérica que ya existe: "valoró N canciones", "marcó N favoritos",
"registró N escuchas" — sin mención al álbum ni enlace a su página, la agrupación genérica
nunca lo tuvo. Los buckets son independientes: una canción favoriteada Y valorada participa
en ambos grupos por separado, sin un umbral cruzado entre tipos. Un bucket de escuchas que
resulte ser todo del mismo tema sigue evaluándose primero como pico de rotación, mismo
criterio de precedencia que fuera de un tramo de álbum. Un favorito de paso (agregado y
quitado) queda como su propia entrada suelta sin quitarle al grupo de valoraciones la chance
de alcanzar su umbral — el problema concreto que motivó el rediseño.

El álbum de una canción se resuelve vía su edición ingerida (`track` → `release` →
`release_group`, `RECORDING_ALBUM_ID_SQL`/`RECORDING_ALBUM_TITLE_SQL` en `feed.ts`, mismo
patrón que `PRIMARY_ARTIST_SQL`) — lo pueblan las fuentes `listen`, `rating` y `favorite` de
`listFeed`; comentarios y reseñas no alimentan el tramo.

## Página `/me/feed` (`refine-feed-page-phase1`)

`/me/feed` es la versión completa del feed de seguidos; `/activity` → Siguiendo es la vista corta. Se llama
"Actividad" (migas Inicio / Actividad, título y subtítulo a la izquierda, `max-w-3xl`).

- **Filtros en la URL:** `q`, `kind` y `author` (nombre de usuario de un seguido aceptado) con `replaceState`. La
  página valida los tres —un `kind` fuera de `FEED_KINDS` o un `author` que no se sigue se ignoran— y sirve la primera
  página ya filtrada; `FeedList` la siembra solo para esa combinación. Selects en caja con "Todos los tipos" / "Todas
  las personas", 44 px con puntero grueso (`FilterSelect`, en todos sus usos).
- **Bloques de fecha y tarjeta de reseña:** los mismos opt-in de `FeedActivityList` que usa `/activity`.
- **Audiencia:** solo en el rastro propio (`variant` "self"/"own"). En una fila ajena no se muestra en ninguna
  superficie: si el lector la ve, ya puede verla.
- **Vacíos:** sin seguidos, "Todavía no sigues a nadie" con "Buscar personas" (y sin barra de filtros); con seguidos
  sin actividad visible, "La gente que sigues todavía no publicó nada" con "Ver la comunidad".

### Personas, chips y novedades (`redesign-feed-people`)

- **Franja de personas** (`FeedPeopleStrip`): "Todas" y cada seguido con su avatar (`listFeedAuthors` resuelve la foto
  por lote), botones con `aria-pressed` en una fila desplazable. Reemplaza el select de persona; elegir otra vez a la
  persona activa vuelve a "Todas". `author` en la URL sigue siendo el nombre de usuario.
- **Chips de tipo** (`FeedKindChips`, compartido con `/activity`): los nueve tipos en orden de uso. Reemplaza el select.
- **"Toda la comunidad →"** en la cabecera, hacia `/activity`.
- **Última visita:** `app_user.feed_seen_at` (`0078`). La página lee la marca anterior en el servidor y el listado la
  mueve al montarse con `PUT /api/me/feed/seen` (nunca en el render del servidor: un prefetch no debe moverla). Lo
  posterior va bajo "Nuevo desde tu última visita" antes de los bloques de fecha (`withDateSections` con `newSince`).
  La primera visita no marca nada; recargar mueve la marca.
- **Punto de novedades:** `listAuthorsWithNewActivity` reusa `listFeed` (mismas reglas de visibilidad) sobre las 50
  entradas más recientes y devuelve los autores posteriores a la marca; esas personas van primero en la franja, con un
  punto ámbar y ", tiene actividad nueva" para lectores de pantalla. Quien solo tiene novedades más allá de esas 50 no
  lleva punto.

### Filas por disco y día, riel y cierre (`redesign-feed-entries`)

- **Una fila por persona, disco y día** (`FeedAlbumDayRow`, opción `albumDays` de `groupFeedRuns`, solo con
  `variant="feed"`): entradas estrictamente contiguas de la misma persona sobre el mismo álbum (objetivo
  `release-group`) el mismo día calendario de la zona horaria de la app, a lo sumo una de cada tipo (escucha, favorito,
  valoración, reseña, comentario, colección, búsqueda). Hacen falta dos o más y al menos una que no sea de opinión; si
  no, sigue la fila de opinión. Se evalúa antes que la opinión, el barrido y las corridas. Render: celda y título del
  álbum, autor y fecha sin verbo, chips (valoración, favorito, escucha con contexto y reacción, colección, búsqueda) y
  debajo reseña, comentario y nota de escucha. Aplica también a Inicio y a `/activity` → Siguiendo; nunca al rastro
  propio.
- **Riel lateral desde `lg`** (`FeedContextRail`): la convergencia (`getNetworkConvergenceWithFallback`: 7 días y, sin
  obras, 30 con el mismo umbral; el título dice "esta semana" o "este mes") y "Quiénes más se movieron"
  (`listMostActiveAuthors`: hasta cinco seguidos con más entradas en 7 días entre las 50 más recientes de `listFeed`, sin
  cifras, enlazados a `/me/feed?author=…`; `FeedList` lleva `key` con los filtros para reiniciarse). Por debajo de
  `lg`, la convergencia va encima del listado y el riel no se muestra.
- **"Estás al día":** la primera sección de fecha después del bloque "Nuevo" lleva `afterNew` y el listado dibuja la
  línea encima.

## Convergencia de la red (`add-network-convergence`)

Un **panel "En tu red esta semana"** en la cabecera de `/me/feed`, encima del listado
cronológico (`NetworkConvergence.tsx`, Server Component, colapsa si vacío): hasta 5 obras
con las que **≥ 3 personas distintas de la red del lector** se relacionaron en los últimos
**7 días**. Es la capa **"relevante"** —en qué coincide la red— distinta de la capa
**"social"** (el listado cronológico) y del **pico de rotación** (el propio comportamiento
del lector).

- **Interacción** = entrada de diario, valoración, reseña o favorito de un seguido con
  relación aceptada, sobre un `release-group` **o** un `recording` (nunca artista, sin
  roll-up canción→álbum). Los cuatro tipos cuentan **por igual** en Fase 1 (ponderar
  reseña > registro se difiere, D9). El umbral cuenta **personas distintas**, no
  interacciones: 5 escuchas de una persona no mueven nada.
- **Visibilidad** idéntica al feed: audiencia `followers`/`public` para escucha/favorito,
  rating y reseña públicos implícitos, bloqueo en cualquier dirección excluye a la persona.
  La actividad del **propio lector no cuenta**.
- **Síntesis única**: una fila por obra —carátula, título enlazado, artista, hasta 3
  nombres + "y N más", y la cifra "{N} personas que seguís"—. Nunca una fila por persona ni
  un desglose de quién escuchó / valoró / reseñó. Tono cultural: sin "tendencia", sin
  fuego, sin insignia de número, sin ranking global.
- **Aditivo**: las entradas individuales que alimentan una convergencia siguen apareciendo
  en el listado cronológico de abajo con su presentación por tier. Suprimirlas o colapsarlas
  es una refinación posterior (`add-network-convergence`, OQ2).
- **Cálculo**: `getNetworkConvergence(viewerId)` (`src/services/feed/convergence.ts`),
  `cache()` por request, sin tabla materializada, sin endpoint ni fetcher (mismo criterio
  que `taste-fingerprint` / `profile-in-rotation`). Una sentencia SQL: `UNION ALL` de las
  cuatro fuentes filtradas por seguidos visibles + ventana → `GROUP BY release_group_id,
  recording_id HAVING COUNT(DISTINCT user_id) >= 3` → catálogo + `json_agg` de la muestra
  de nombres. Umbrales y ventana como constantes con nombre.

### Las cuatro naturalezas de actividad

| Naturaleza | Pregunta | Dónde vive |
|---|---|---|
| **Personal** | ¿Qué hice yo? | diario (`/me/diary`), rastro reciente y "En rotación" del perfil — sin filtro de audiencia para uno mismo |
| **Social** | ¿Qué hizo cada persona que sigo, en orden? | listado cronológico de `/me/feed` y su preview de Inicio |
| **Relevante** | ¿En qué coincide mi red ahora? | panel de convergencia en la cabecera de `/me/feed` |
| **Automática** | Derivada sin acción explícita | ya sin superficie propia: la franja "También en tu red" se retiró en `expand-feed-coverage` — seguir usuario/artista y la colección pasaron a la capa **Social** |

## Franja de eventos ambiente — retirada (`expand-feed-coverage`)

La franja "También en tu red" al pie de `/me/feed` (`add-feed-ambient-events`) resumía por
autor los eventos tier 4 sin fila propia. Primero perdió "seguir a un usuario" y "seguir a un
artista" (`add-feed-kind-differentiation`, `add-artist-follow-feed-entry`) y, desde
`expand-feed-coverage`, también su última fuente, las altas de colección, que pasaron a la
línea de tiempo (tier 3). Se eliminaron `getFeedAmbientEvents` (`ambient.ts`) y
`FeedAmbientStrip`.

### "Tu rastro reciente" — variante `self`

`FeedActivityList variant="self"` (que usa `RecentSelfActivity`): **sin celda y sin
columna de autor** (ya sabés que sos vos), con un **hairline izquierdo continuo**
(`border-l`) y las filas indentadas — un margen bajando por tu propio diario. Mismo
contenido y misma clasificación de peso que "Tu feed". `listMyRecentActivity` suma también
las altas de colección y de wishlist y los Caminos propios, sin filtro de audiencia (es
contenido propio), con las mismas queries compartidas que `listFeed`. Desde `add-games-to-activity` suma también las listas,
Láminas, torneos en vivo y ligas propios (las Láminas sin nada que mostrar no), pero **Inicio pide solo escuchas,
valoraciones, comentarios y reseñas** para «Última vez».

### Fechas

Fecha **relativa** ("hace 2 días") en todas las superficies de feed de la misma página
— `FeedActivityList` vía `useFormatter()` + `useNow()`; los bloques compactos de Inicio
(`CommunityActivity`, `PublicLists`) vía `relativeFeedDate` (`feed-dates.ts`, server, con
el `now` global de `getRequestConfig`). La fecha absoluta va siempre en `dateTime`/`title`
del `<time>`.

### Solo lectura

`/me/feed` no ofrece acciones sobre las entradas (reaccionar, responder, editar); los
únicos controles son enlaces al perfil del autor y al objetivo. El fallo de "Cargar más"
muestra un `role="alert"` y el botón pasa a "Reintentar".

### Bloques compactos de Inicio

`CommunityActivity` (ratings + comentarios) y `PublicLists` (eventos de lista) siguen con
su propia fila compacta densa (`CompactActivityRow` / `CompactListRow`, hairline
`divide-y`, carátula 40px decorativa). `redesign-feed` les quitó la rama no usada que
renderizaba `FeedEntryCard` full-width y el prop `withCover`; `FeedEntryBody` se
eliminó. `targetHref` vive ahora en `src/components/feed/feed-target.ts` (módulo puro,
Server + Client); la fecha relativa server-side en `feed-dates.ts`.

Carátulas de canciones y artistas: el feed no las **resuelve** (el objetivo `recording`/
`artist` no trae `coverThumbUrl`); la celda cae al disco. El **nombre del artista** sí
llega ahora — `FeedTargetInfo`/`ListenTargetInfo` ganaron `artistName` (opcional), que
`listFeed` puebla con el artista principal acreditado (`PRIMARY_ARTIST_SQL`, subquery
escalar sobre `credit` con `role='primary'`).

## Superficie pública `/activity` (`add-community-activity-surface`)

Vitrina pública de actividad de la comunidad, enlazada desde la barra general del Header
junto a Buscador · Explorar · Listas. Accesible con y sin sesión.

Sin sesión, la página muestra una única sección sin pestañas:

- **Recientes** — ratings vigentes, comentarios y **reseñas de álbum** de cualquier usuario
  con perfil `public`, sin requerir seguimiento, en orden cronológico paginado. Sin
  recomendación ni señal de popularidad fabricada. Como en el feed de seguidos, los comentarios y
  reseñas ocultos por moderación no aparecen (`redesign-activity-page`: antes ninguna de las dos
  fuentes los excluía). Suma las tier lists, Tops y cuadros **públicos** (chip «Tier lists y tops»); las listas
  normales, los torneos en vivo y las ligas quedan fuera (`add-games-to-activity`).

Con sesión, se suman dos fuentes más y las tres pasan a mostrarse como pestañas
(`ActivityTabs`) en vez de apiladas verticalmente — con las tres secciones completas una
debajo de otra, la página se volvía demasiado vertical para llegar a la última:

- **Siguiendo** — es **el mismo `listFeed`** que alimenta `/me/feed` (con los torneos en vivo y ligas de tus seguidos,
  chip «Torneos», misma presentación con `FeedActivityList`, `variant="feed"`), sin filtros propios.
- **Tú** — es **el mismo `listMyRecentActivity`** que alimenta "Tu rastro reciente" de Inicio,
  pero con `variant="own"`: la anatomía de `feed` (celda de carátula) sin autor, para que se lea
  igual que las otras dos pestañas. Inicio sigue con `variant="self"` (riel de línea de tiempo).

Las etiquetas son cortas ("Recientes · Siguiendo · Tú") para que las tres quepan a 375px; si una
traducción desborda, el borde de la barra se desvanece (`redesign-activity-page`).

Las tres pestañas usan la **misma presentación** (`FeedActivityList` con `clamp`; "Recientes" con
`variant="feed"`): antes "Recientes" usaba la fila compacta del bloque de Inicio (`CompactActivityRow`, sin
avatar ni artista) y la misma valoración se veía distinta al cambiar de pestaña. Para eso
`listCommunityActivity` puebla `artistName`/`artistId` con el artista principal acreditado
(`PRIMARY_ARTIST_SQL` / `PRIMARY_ARTIST_ID_SQL`, como `listFeed`). Las pestañas son subrayadas (como la
navegación del Header); el hover de una pestaña inactiva cambia solo el color del texto.

**Marco y cabecera** (`redesign-activity-phase1`, 2026-11, dirección «B · Pulso» de la auditoría en
`mockups/activity-2026-11/`): la página usa el marco de 88rem de Inicio y Explorar (`px-4 sm:px-8 xl:px-12`), con el feed en su
ancho de lectura (`max-w-3xl`) y el riel en 300 px. Abre con una cabecera de página: miga de pan, título en la escala de Explorar y
la frase «…en orden de llegada». Sin sesión, la cabecera suma «Crear cuenta» (`/auth/register`) e «Iniciar sesión»
(`/auth/login`), con los textos de `common`: en el teléfono la tarjeta del riel queda debajo de la lista y la invitación no entraba
en la primera pantalla. Sin sesión, el encabezado «Recientes» de la única sección es solo para lectores de pantalla (`sr-only`, la
sección se etiqueta con él), porque a la vista repetía el título. Por debajo de `lg`, los chips de tipo van en una franja fija bajo
la cabecera global (`top-[4.3125rem]`) mientras se recorre la lista del panel, y su borde derecho se desvanece si la fila desborda
(`fadeOverflow` de `FeedKindChips`, con el hook `useOverflowFade` que también usa la barra de pestañas; `/me/feed` no lo activa).
Plan de tres fases en `openspec/changes/archive/2026-11-29-redesign-activity-phase1/design.md`.

**Filas por peso** (`redesign-activity-phase2`, opt-in `weighted` de `FeedActivityList`, solo `/activity` y en sus tres pestañas):
una corrida plegada con objetivos de catálogo (valoraciones; en «Siguiendo» también escuchas, favoritos, colección y «En tu búsqueda»)
deja de ser una fila subordinada con títulos separados por comas y pasa a un **estante** de hasta 4 elementos. Cada uno muestra la
carátula (o el disco de reserva), el título truncado y, en las valoraciones, la nota compacta `★ 4,5` / `★ 86/100`; si hay más, «y N
más» lleva al perfil. Las corridas de seguir conservan la línea de texto. La fila de una reseña dobla su carátula desde `sm` (96 px; 48
en el teléfono) y su tarjeta lleva el titular a 20 px y el extracto en serif de 16 px. Comentarios y notas pasan a 16 px, el metadato a
13 px con avatar de 22 px y los encabezados de bloque de fecha a 12 px. `/me/feed`, Inicio y el diario no pasan `weighted` y no cambian.
**Contexto dentro del feed** (`redesign-activity-phase3`): por debajo de `lg` el riel va después de la lista, así que
«Con más conversación esta semana» entra al feed como una tira horizontal de carátulas (`ConversationStrip`) después de la cuarta fila y,
sin sesión, una invitación compacta (`JoinInvite variant="compact"`) después de la octava (o al final si hay menos filas). Las dos van
como `interludes` de `FeedActivityList` (`li role="presentation" lg:hidden`; los encabezados de bloque de fecha no cuentan) en las tres
pestañas, y debajo del estado vacío si el panel no tiene filas. Desde `lg` siguen en el riel, que las oculta por debajo de `lg`
(`inlineBelowLg`); en el teléfono, el riel solo conserva «Sigue a más gente» (con sesión, si sigue a menos de 3). La tarjeta del riel sin
sesión es «Súmate a la conversación», con tres beneficios (valorar con estrellas o de 1 a 100, reseñar y comentar, seguir personas) y el
botón neutro: el ámbar queda para la acción de la cabecera. La tira no muestra avatares de quienes conversan: la cifra se esconde por
debajo de 5 personas justamente para no delatar quiénes son.

**Riel nunca vacío y ancho repartido** (`balance-activity-layout`): con sesión y 3 o más seguidos, el riel suma «Gente que sigues» (las
primeras 6 de `listFeedAuthors`, en orden alfabético, con avatar y nombre, el total y «Ver su actividad» hacia `/activity?tab=following`).
Antes, sin conversaciones de la semana, el riel quedaba vacío y la mitad derecha de la página también. Con sesión, por debajo de `lg`, el
riel siempre va después de la lista. El feed crece hasta 52rem y el riel mide 360 px desde `xl`.

La pestaña activa vive en `?tab=` (`following`, `you`; sin parámetro, Recientes; sin sesión se
ignora). `ActivityTabs` la deriva de `useSearchParams` y la escribe con `history.replaceState`, sin
apilar historial ni volver a renderizar el server component. El servidor pide la página 1
completa solo de la pestaña de la URL; de las otras pide una entrada (`pageSize` 1) para saber si
tienen contenido. Las pestañas que no vinieron del servidor se piden al elegirlas, con un
esqueleto mientras tanto y prefetch al pasar el mouse o enfocarlas. `tabFromParam` vive en
`activity-tab-param.ts`, fuera del módulo cliente, porque la página (servidor) también lo usa.

Cada pestaña es una `CommunityActivitySection` independiente con su propia paginación
(`useInfiniteQuery`); solo se monta la pestaña activa, y el caché de React Query evita
volver a pedir la página 1 al regresar a una pestaña ya visitada. Si una pestaña no tiene
contenido muestra un estado vacío con una acción en vez de desaparecer: "Siguiendo" distingue "aún
no sigues a nadie" de "la gente que sigues no publicó nada" (`listFeedAuthors`) y ofrece
"Descubrir personas" (`/users`); "Recientes" y "Tú" ofrecen "Explorar música" (`/explore`). La página entera solo cae al `EmptyState` global cuando
ninguna de las fuentes disponibles tiene contenido.

El servicio que alimenta "Recientes" —`listCommunityActivity` (antes en
`src/services/home/home.ts`, solo ratings + comentarios, sin paginar)— se generalizó a
`src/services/activity/community-activity.ts`: suma reseñas y pagina por cursor
(`cursor`/`pageSize`/`nextCursor`/`hasNext`, `fix-db-high-priority`) con la misma fusión por fuente que `listFeed`. El bloque
compacto de Inicio (`CommunityActivity`, `AnonymousHome`/`AuthenticatedHome`) pasa a
consumir esta versión pidiendo una sola página chica; su composición visual no cambia, salvo
que ahora también puede mostrar una reseña reciente.

`GET /api/activity/recent` (público) alimenta la sección "Recientes"; "Siguiendo" reusa
`GET /api/me/feed` y "Tú" reusa `GET /api/me/recent-activity`, ambos sin cambios en su contrato.

**Filtros por tipo** (`redesign-activity-page`, fase 2): sobre la lista, una fila de chips. En
"Recientes": Todo · Reseñas · Comentarios · Valoraciones, servidos por el `kind` opcional de
`GET /api/activity/recent` (aditivo: con `kind` solo se consulta esa fuente). En "Siguiendo" se suman
Escuchas y Listas, con el `kind` que `/api/me/feed` ya aceptaba. "Tú" no tiene chips. El filtro vive en
`?kind=`, validado contra la pestaña: un valor que no aplica se ignora. Cambiar de pestaña lo quita, y
el servidor lo aplica solo a la página completa de la pestaña activa. La página del servidor solo
siembra la query del mismo filtro con el que se pidió. Un filtro sin resultados ofrece "Ver todo", y no
dispara el estado vacío global.

**Bloques de fecha y tarjeta de reseña** (solo `/activity`, opt-in en `FeedActivityList`):
`dateSections` intercala encabezados "Hoy / Esta semana / Este mes / Antes" (`feed-date-sections.ts`:
"Hoy" es el día calendario en la zona horaria de la app; semana y mes son ventanas móviles de 7 y 30
días). Cada fila conserva su fecha relativa. `reviewCard` presenta la reseña como tarjeta elevada:
estrellas (si viene fusionada con su valoración), titular, extracto a 4 líneas y "Leer reseña" hacia su
página. `/me/feed` e Inicio conservan la cita con borde petróleo.

**Riel de contexto** (fase 3, `ActivityContextRail`): desde `lg`, una columna de 280px a la derecha del feed, que conserva
su ancho de lectura; por debajo, después de la lista. Tiene dos módulos y cada uno se oculta si no tiene nada:
- **"Con más conversación esta semana"** (`listTrendingConversations`, `services/activity/trending-conversations.ts`): reglas en
  `docs/01-domain/business-rules.md` ("Conversación de la semana"). Los candidatos sin el filtro del lector se cachean 10 minutos
  en memoria y el bloqueo se resta por lector.
- **"Sigue a más gente"**: con sesión, solo si sigue a menos de 3 personas (→ `/users`); sin sesión, invita a crear una
  cuenta.

**Línea de metadato** (corrección compartida con `/me/feed` e Inicio): autor, verbo con su ícono,
audiencia y tema son unidades indivisibles (`MetaUnit`), con el separador " · " al inicio de cada
unidad, así ninguna línea termina en "·" ni separa el ícono de su verbo. Desde `sm` la fecha va en
su columna a la derecha; por debajo viaja al final del texto como una unidad más. No se abrevia:
en español los estilos `short`/`narrow` de `Intl` dan "hace 2 m" (mes) y "hace 2 a" (año). En
`variant="self"` la nota va en su propia línea bajo el título, sin depender del largo del título.

## De dónde sale el contenido del feed

Ver `listening-diary-and-ratings.md`, sección 5, para el detalle completo. Resumen:

- Nueva entrada del diario de escucha (`listen_entry`), con o sin texto/reacción.
- Cambio de valoración vigente (`rating.stars`) respecto al valor anterior.
- Nuevo comentario.
- Nueva reseña de álbum, o edición de una existente (refecha la entrada, no la duplica).

No se materializa una tabla de eventos aparte desde el día uno — se computa como una unión
ordenada por fecha de las fuentes, filtrada por a quién sigue el usuario.

## Descubrimiento social pasivo

También descrito en `listening-diary-and-ratings.md`, sección 7: en vez de un motor de
recomendación algorítmico (explícitamente descartado en `vision.md`), el patrón "gente que
amó X también amó Y" se resuelve como una query de co-valoración sobre `rating`, no como
un modelo de recomendación.

## Grafo social

El grafo social (seguimiento unilateral) ya existe desde el cambio `add-social-profile-follow`.
Las reglas de visibilidad del feed dependen de él (relación `accepted` + ausencia de bloqueo).