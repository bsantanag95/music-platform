# Listas y favoritos

**Fase:** 5 (roadmap). **Estado:** ✅ Implementado (cambio `add-favorites-and-lists`). Este
documento es la especificación de producto cerrada; el detalle de implementación vive en el
change de OpenSpec y en `04-api/contracts.md`.

## Favorito

- Señal simple de interés, sin escala numérica. Aplica a **artista, álbum (release group) y
  canción (recording)**.
- Es un toggle idempotente: un usuario tiene a lo sumo un favorito por objetivo; marcarlo de
  nuevo no duplica, y quitarlo cuando no existe no produce error.
- Tiene **audiencia propia** (`private`/`followers`/`public`, default `followers`),
  independiente de la escucha, la valoración y el comentario del mismo objetivo.
- No implica rating, comentario ni escucha; marcarlo no crea ni modifica ninguna de esas
  acciones.
- Se puede quitar. La audiencia se puede cambiar después de publicar.

## Sección `/me/favorites` (cambio `rework-favorites-section`)

**Estado:** ✅ Implementado. `/me/favorites` dejó de ser una lista plana de texto y pasa a ser
el **retrato personal del gusto**: la única vista completa y navegable de todo lo marcado.
Mantiene el mundo visual vigente ("The Vinyl Listening Room") y los principios de producto
(señal liviana sin escala, sin gamificación).

### Alcance de la sección

- **Superficie única, sin sub-navegación.** Deliberadamente no hay pestaña social de
  "favoritos de quienes seguís": ese descubrimiento ya lo cubren el feed y el perfil de cada
  persona. Favoritos es el espacio personal que contrapesa a la sección de listas.
- **Encabezado-retrato:** conteo de favoritos por tipo (`counts`) como dato, para orientar
  sin gamificar.
- **Muro agrupado por tipo** (artistas · álbumes · canciones), una sola consulta ordenada por
  rango de tipo y el cliente la parte en secciones. Tres tratamientos de ficha: **álbum** con
  carátula, **artista** con placa tipográfica (los artistas no exponen carátula; la placa muestra la primera letra o dígito del nombre, sin contar signos del principio, `artistInitial`), **canción**
  con la silueta de disco del sistema (las canciones tampoco). Nunca un rectángulo vacío.
- **Toolbar:** búsqueda por título del objetivo o artista acreditado (`q`), filtro por tipo (`type`), filtro por
  audiencia (`audience`) y orden (`sort`: recencia / alfabético). Todo en servidor, sobre el
  conjunto completo. Mismo patrón que `/me/lists` y `/me/diary`.
- **Gestión de audiencia:** selector inline por ficha (usa el `PATCH` existente) y **cambio
  en lote** — un modo "Seleccionar" con casillas y una barra de acción fija que cambia la
  audiencia de las N seleccionadas de una vez. Cierra el hueco de que la audiencia solo se
  fijaba a `followers` al marcar y no se podía revisar desde ninguna parte.
- **Vista de perfil ajeno `/users/[username]/favorites`** hereda el muro en modo lectura (sin
  toolbar, sin edición de audiencia, sin selección).
- **Afinado de la página** (cambio `refine-favorites-page-phase1`, mismo procedimiento que `/me/ratings`):
  - Sin parpadeo: hasta leer el modo guardado (`localStorage`, defecto Detallada) el listado es un
    marcador neutro y el conmutador queda oculto sin perder su espacio.
  - Un solo ancho (`max-w-4xl`, fijado por la página; el muro no fija el suyo, así el perfil público
    conserva el de su página) y el título alineado con el contenido.
  - Cabecera honesta: con búsqueda o filtros de tipo o audiencia cuenta resultados ("3 resultados",
    "Ningún resultado"; con filtro de tipo, el total de ese tipo) en vez de "sin artistas · sin álbumes ·
    sin canciones"; sin favoritos y sin filtros no hay cabecera (el estado vacío ya lo dice); solo
    ordenar no cambia la etiqueta. El conmutador sigue visible con filtros sin resultados.
  - Barra legible: los selectores muestran su texto completo y su nombre (Tipo, Audiencia, Ordenar).
  - Sin tipo repetido bajo el encabezado de sección (fichas, filas e Índice sin columna de tipo; la
    fecha se conserva), controles de al menos 11 px y acciones del Índice a contraste normal.
  - Áreas táctiles con puntero grueso: conmutador, selector de audiencia, "Quitar favorito",
    "Seleccionar", barra de selección y "Listo" a 44 px; casillas a 24 px. Quitar se anuncia a lectores de
    pantalla y el error de guardar o quitar aparece junto a la ficha (el del lote sigue global).
  - Las seis primeras carátulas se cargan con prioridad.
- **Segmentos y fichas de audiencia** (cambio `redesign-favorites-summary-toolbar`, Fase 2): el filtro de tipo
  es un control segmentado `Todo · Artistas · Álbumes · Canciones` con su cantidad (`counts`, que ya ignora el
  filtro de tipo), junto al buscador, y también en el perfil público. El filtro de audiencia (solo vista
  propia) son tres fichas `Público · Seguidores · Privado` con su cantidad (`facets.audience`, calculada sin el
  filtro de audiencia) que alternan al pulsarlas. Reemplazan a los selectores de tipo y audiencia; el orden
  conserva su selector. Al cambiar la audiencia de una ficha, quitarla o cambiarlas en lote, las cantidades se
  ajustan en el lugar (en la caché de la consulta, así un fallo las restaura) sin recargar ni reordenar la lista.
- **Vistas rehechas** (cambio `redesign-favorites-views`, Fase 3):
  - **Insignia de audiencia y menú `⋯`** (`FavoriteActions`, vista propia): la audiencia se muestra como
    insignia con icono (candado, personas, globo) y, junto con el `⋯`, abre un menú (`menu` con
    `menuitemradio` por audiencia y `menuitem` "Quitar favorito"; Escape, clic fuera y flechas; foco de vuelta).
    Reemplaza al `select` por ficha y al enlace "Quitar". No existe en modo lectura.
  - **Quitar con "Deshacer":** al quitar aparece "Quitado de favoritos · Deshacer" (6 s). Deshacer re-crea el
    favorito con su audiencia anterior (`POST` con `audience`; la fecha de marcado se reinicia). El aviso se limpia
    al usarlo porque `POST` alterna.
  - **Gráfico limpio:** portada, título, artista y `⋯`; una marca con el icono de la audiencia sobre la portada solo
    si no es pública (y solo en la vista propia).
  - **Índice como tabla** con encabezados (Título, Fecha, Audiencia; visibles desde `sm`), sin audiencia ni
    acciones en modo lectura.
  - **Modo selección:** casillas de 24 px, ficha o fila resaltada, "Seleccionar todo" por sección y barra con
    audiencias, "Quitar" (con confirmación en la barra; sin `DELETE` en lote se quita favorito a favorito y,
    si alguno falla, se restaura la lista) y "Listo".
- **API:** `GET /api/me/favorites` gana `q`/`type`/`audience`/`sort` y `counts`;
  `PATCH /api/me/favorites` acepta `{ ids: string[], audience }` además de `{ id, audience }`.
  Sin migraciones. Ver `docs/04-api/contracts.md`.

### Fuera de esta entrega

- Descubrimiento social de favoritos (feed y perfil ya lo cubren).
- Nota, texto libre, orden manual o "fijar" por favorito — eso es territorio de listas.
- Rediseño de `FavoriteButton` en las páginas de catálogo.
- Cualquier contador o insignia de "marcaste favorito pero no valoraste / no escuchaste".

## Listas

- Colección curada armada por un usuario, de **un solo tipo de entidad** por lista (solo
  artistas, solo álbumes o solo canciones).
- Primera versión de **propiedad de un único usuario** (no colaborativa).
- Campos: título obligatorio (≤100 caracteres), descripción opcional (≤500), `entityType` fijo
  al crear (no modificable), audiencia propia.
- Orden manual de elementos; un mismo objetivo aparece a lo sumo una vez por lista (agregar de
  nuevo es idempotente).
- El propietario puede agregar/quitar ítems, reordenarlos, editar título/descripción/audiencia
  y borrar la lista (borrado físico, elimina ítems en cascada).
- Visibilidad por audiencia; las listas ajenas se filtran por la matriz de visibilidad (bloqueos,
  perfil privado, relación de seguimiento).

## Tema y "sobre qué" (cambio `add-list-themes-phase1`)

Exploración del 2026-11-22 (`mockups/lists-themes-2026-11/`): una lista no decía para qué existía, así que
"Mis 10 recomendaciones de doom" solo se encontraba por su título. Se eligió redefinir `/lists` como un buscador por tema
y contenido (propuesta B), con las puertas por tema de A y la pestaña Listas por tema de las fichas (C), en tres fases.

- **Tema**: vocabulario cerrado de diez valores, en este orden: Por dónde empezar (`start_here`), Recomendaciones
  (`recommendations`), Ranking personal (`personal_ranking`), Joyas ocultas (`hidden_gems`), Para un momento (`moment`),
  Historia y contexto (`history`), Conexiones (`connections`), Balance del año (`year_review`), Curiosidades
  (`curiosities`) y Otro (`other`). Uno por lista. No hay etiquetas libres: con pocas listas se fragmentan y la página
  por tema queda vacía; ampliar el vocabulario es una migración nueva.
- **Obligatorio al crear** (formulario, panel rápido "Nueva lista" y API), sin preselección; se puede cambiar, no quitar.
  Las listas anteriores quedan **sin tema** (`NULL`). Nunca se deduce del título.
- **En `/me/lists`** (cambio `redesign-me-lists-phase1`): una línea bajo la barra dice cuántas listas hay y cuántas están
  sin tema, y al pulsarla filtra por ellas; el tema de cada tarjeta (o «+ Tema») abre un menú con los diez temas, que en
  pantallas angostas es una hoja inferior. La barra filtra además por tema (`?theme=`, con «Sin tema»). Reemplaza al
  panel que repetía los diez temas por cada lista. No hay «deshacer»: el tema se puede cambiar, no quitar.
- **Altas del sistema**: Camino y recorrido de artista → Por dónde empezar (el recorrido, con su artista como "sobre");
  Top N y tier list → Ranking personal. Colecciones generadas y borradores editoriales siguen sin tema hasta la fase 2.
- **"Sobre qué"**: opcional, un artista **o** un género, independiente del contenido ("Pink Floyd, de a poco" trata sobre
  Pink Floyd). Se ve como "sobre <nombre>" enlazado a la ficha.
- **Presentación**: chip con el nombre del tema y un tono propio (tokens `--color-list-theme-*`) en las filas y la vista
  previa del Lector de `/lists`, el encabezado del detalle y las tarjetas de `/me/lists`. Las listas sin tema no muestran
  chip en público.
- **Filtro**: el toolbar de `/lists` suma un selector "Tema" (`?theme=`).

Decisiones de la exploración (D1–D6, tomadas con la recomendación):

1. Las listas siguen siendo de un solo tipo de entidad; las mixtas se tratan aparte.
2. Vocabulario de 9 temas + Otro (arriba).
3. Tema obligatorio al crear; altas del sistema con tema por defecto; las existentes, sin tema.
4. En la ficha, "Guías sobre X" usa solo el "sobre" declarado; la búsqueda usará además las facetas calculadas.
5. Nota por ítem de hasta 140 caracteres (fase 3).
6. Páginas por tema en `/lists/temas/<slug>` (fase 2).

Plan en tres fases:

1. **`add-list-themes-phase1`**: el dato (migración `0098`), creación y edición, clasificación, chip y filtro en el Lector.
2. **Buscador**: búsqueda en título, descripción y contenido con resolución de entidad ("Tratan sobre" / "Contienen", con
   la posición del ítem), facetas calculadas (género, década), puertas por tema sin búsqueda y `/lists/temas/<slug>`, tema
   de colecciones generadas y borradores editoriales.
3. **Fichas y notas**: pestaña Listas de artista, álbum, canción y género con "Guías sobre X" y "Aparece en" por tema;
   nota por ítem.

## Decisiones cerradas (antes del cambio)

- Favorito en tres niveles (artista/álbum/canción) — contradice la definición anterior del
  `domain-model.md` ("solo artista"), corregida en el mismo cambio.
- Listas de un solo tipo de entidad (no mixtas en v1).
- Listas de propietario único (no colaborativas en v1).
- El feed incluye favoritos y eventos de listas (creación y actualización de metadatos, no por ítem).

## Lo que quedó fuera de esta entrega

- Listas mixtas y colaborativas.
- "Añadir a lista" dentro del editor como búsqueda de catálogo (la acción contextual en las
  páginas de artista/álbum/canción agrega el objetivo actual a una lista compatible).

## Sección `/me/lists` (cambio `rework-lists-section`)

**Estantería actual** (cambio `redesign-me-lists-phase2`): página `max-w-6xl` con 2, 3 o 5 columnas. Cada tarjeta propia
lleva el título con su menú ⋯ y una línea de datos (cantidad con su sustantivo e ícono de audiencia); las fotos de
artistas son cuadradas solo aquí. Las listas propias vacías y no fijadas van al final, en filas bajo «Por empezar», con
un enlace al buscador según el tipo (`/search?type=`). Crear una lista abre su detalle, y el detalle vacío ofrece el mismo
enlace. Donde lo que sigue diga otra cosa sobre columnas, tarjetas o listas vacías, vale esto.

**Estado:** ✅ Implementado, salvo la integración al feed de las listas seguidas (ver abajo).
`/me/lists` dejó de ser "una lista de listas" y pasa a ser un **apartado con navegación
interna propia**. Mantiene el mundo visual vigente ("The Vinyl Listening Room", `DESIGN.md`)
y los principios de producto (sin gamificación, grafo social explícito, descubrimiento no
algorítmico).

### Alcance de la sección

- **Sub-navegación** (ARIA tablist, patrón `PopularCommentsTabs`): **Mis listas · Guardadas ·
  Descubrir** (Descubrir pasó a ser un enlace a `/lists` en `redesign-me-lists-toolbar`). Estado de pestaña en la URL (`?tab=`) para que sea enlazable y sobreviva al
  reload. Encabezado y acción "Nueva lista" persisten entre pestañas.
- **Mis listas:** pared de tarjetas (grid 1-col mobile / 2-col ≥md) con **mosaico de portadas
  apiladas** (estilo pila de vinilos); fallback a la silueta de disco para listas de artistas
  y canciones. Toolbar contextual: búsqueda por texto, filtro por tipo de entidad y orden
  (recencia / alfabético). Creación por **compositor inline** arriba de la pared (reusa
  `ListForm`), sin cambiar de ruta.
- **Guardadas:** listas ajenas visibles que el usuario marcó (tabla `list_save`, PK
  `(saver_id, list_id)`). "Guardar" es un marcador privado; el guardado tiene además el eje
  `following`. Una lista guardada que pasó a privada o quedó tras un bloqueo se muestra como
  "ya no disponible" (`unavailable: true`) y se puede quitar, nunca se filtra en silencio.
- **Descubrir:** listas de audiencia `public` de perfiles `public`, excluyendo las propias y
  cualquier bloqueo, en orden cronológico descendente (no "para vos"). Muestra dueño (→
  perfil), tipo, conteo de ítems y tiempo relativo.
- **Gestión en Mis listas:** por tarjeta, Fijar/Desfijar · Editar (→ detalle) · Eliminar con
  confirmación (desde `redesign-me-lists-views`, en un menú ⋯ con edición en diálogo). **"Fijar"** sube las listas propias favoritas arriba (tabla aparte
  `user_list_pin`, para no tocar `user_list.updated_at`); no es un orden manual total en v1.
- **Detalle `/me/lists/[listId]`:** en `rework-lists-section` recibió un pase visual (mosaico
  en cabecera, filas con carátula, número de posición, ↑/↓ por teclado). Reelaborado a fondo
  en `rework-list-detail` (ver la sección de más abajo): tres modos de vista, gestión interna
  de ítems y vista de lectura de lista ajena.
- La vista de perfil ajeno `/users/[username]/lists` hereda la tarjeta nueva (mosaico +
  conteo) y la acción Guardar/Seguir.
- **API:** `GET /api/me/lists` gana `q`/`entityType`/`sort`; nuevos `POST|DELETE
  /api/me/lists/{id}/pin`, `POST|GET /api/me/saved-lists`, `DELETE /api/me/saved-lists/{id}`,
  `GET /api/lists/discover`. Ver `docs/04-api/contracts.md`.

### Fase 1 del rediseño (`refine-me-lists-page-phase1`)

Una auditoría en escritorio y a 375 px corrigió lo que fallaba sin cambiar el diseño de tarjetas y vistas:

- **Página:** `max-w-4xl`, título a la izquierda con una línea de descripción (como Pendientes, Favoritos y Colección).
  El detalle propio usa el mismo ancho y abre con «← Listas».
- **Filtros en la URL:** buscar, tipo y orden de Mis listas se escriben como `?q=&type=&sort=` (solo lo que difiere del
  defecto, con `replaceState`, conservando `tab`) y la página los lee al abrir; un valor inválido se ignora. El listado
  de un perfil ajeno no los escribe.
- **Tarjetas:** Fijar, Editar y Eliminar nombran la lista («Eliminar Best AOR songs») y miden 32 px (44 con puntero
  grueso). Un fallo al borrar o al fijar se avisa bajo esa tarjeta.
- **Eliminar** abre un diálogo, en la tarjeta y en el detalle, que nombra la lista, dice cuántos elementos se pierden y
  que no se puede deshacer (el borrado es físico).
- **Reordenar en el detalle:** las flechas miden 32 px (44 con puntero grueso); las que no aplican en un extremo quedan
  invisibles pero conservan su lugar. En Índice los controles están siempre visibles. El modo guardado se lee antes de
  pintar (marcador neutro), sin el salto desde Detallada.

### Fase 2 del rediseño (`redesign-me-lists-toolbar`)

- **Cabecera** con título, descripción y «+ Nueva lista», que abre un diálogo con el formulario (el mismo `ListForm`) en
  las dos pestañas; `?new=1` lo abre al cargar. Creada desde Guardadas, se pasa a Mis listas. Se retiró el formulario en
  línea.
- **Dos pestañas con su total** (Mis listas · Guardadas), que se actualiza al crear, borrar o dejar de guardar. Descubrir
  dejó de ser pestaña: repetía «Recientes» de `/lists` con tarjetas viejas. Queda el enlace «Descubrir en Comunidad →» y
  `?tab=discover` redirige a `/lists`.
- **Barra en una fila**: buscador, segmentos de tipo con cifras (un tipo sin listas queda deshabilitado) y el orden con
  la etiqueta dentro, como en Pendientes. Las cifras salen de `counts`, contadas sin filtros. Sin ninguna lista, solo se
  ve el estado vacío.
- **Guardadas** con la misma barra: búsqueda, tipo y orden (fecha de guardado o alfabético) en el servidor, y en la URL.

### Fase 3 del rediseño (`redesign-me-lists-views`)

- **Estantería** en Mis listas y Guardadas (la variante `shelf` de `/lists`): mosaico a todo el ancho de su columna,
  título y metadatos debajo; dos columnas en móvil, cuatro desde `md`. La descripción se lee en el detalle.
- **«Fijadas»** es una sección arriba de «Todas», no una marca en los metadatos.
- **Menú ⋯** sobre la carátula de cada lista propia: Fijar arriba / Desfijar, Editar datos… (título, descripción y
  audiencia en un diálogo; el mismo formulario `ListMetaForm` que el detalle), Ver como la ven otros (si no es privada) y
  Eliminar lista…. Desaparecieron los enlaces de texto.
- **Lista vacía:** un recuadro punteado dice qué agregar («Añade el primer álbum») en lugar del disco genérico.
- **Detalle:** cada fila lleva subir, bajar y un ⋯ con Al principio, Al final, Mover a la posición… (diálogo con un número
  de 1 a N) y Quitar. Quitar es inmediato y un aviso ofrece Deshacer durante 6 s: vuelve a agregar el objetivo y repone el
  orden anterior. El modo Gráfico conserva su barra.
- `RowMenu` se abre hacia la derecha si a la izquierda no hay lugar, sus opciones miden 44 px con puntero grueso y Escape
  devuelve el foco al disparador (afecta a todos sus usos).

### Continuación pendiente: listas seguidas en el feed

El efecto de `following` sobre el feed de actividad —que la actualización de una lista
seguida aparezca en el feed de quien la sigue— se implementa en el cambio de continuación
**`add-followed-lists-to-feed`**, que modifica `activity-feed` (sexta fuente en la
composición bajo demanda + deduplicación por clave de evento). `following` ya se persiste y
se expone (`src/services/lists/saved-lists.ts`: `followedListIds`, `savedStateFor`).

### Superficie pública `/lists` (cambios `add-community-lists-surface`, `rework-public-lists-surface`, `redesign-lists-page`)

Descubrimiento de listas de la comunidad en ruta propia `/[locale]/lists`, enlazada desde la
barra general del Header junto a Explorar. Accesible con y sin sesión.

La superficie tiene **dos estados** derivados de la URL (`?q=&type=&sort=`), con un **toolbar de
exploración siempre visible**: búsqueda por texto, tipo como control segmentado (Todas · Artistas · Álbumes · Canciones) y
orden ("Más guardadas" / Recientes; en la vitrina el control dice "Ordenar", sin valor). Los tres miden 44 px; desde `lg` van en
una fila y por debajo los cuatro segmentos ocupan una fila propia, sin desplazamiento (cambio `redesign-lists-phase1`; antes
eran chips de 28 px que se salían de la pantalla junto al orden):

- **Vitrina** (sin filtros): Destacadas y el **lector** (cambio `redesign-lists-phase2`, ver abajo), y sin sesión la banda
  «Arma tus propias listas»; ya no hay riel lateral.
- **Explorar** (con algún filtro): el mismo lector con una única lista paginada de
  resultados (filtrados y ordenados en el servidor), encabezada por un rótulo ("12 listas · Más guardadas", "Más de N" si hay
  más páginas, porque la respuesta no trae total) con "Limpiar filtros", y el estado "sin resultados". El orden `popular`
  ("Más guardadas", para no confundirlo con la sección Populares) incluye las listas sin guardados al final. Sin pestañas,
  sin Destacadas ni banda; la vista previa también aparece.

**Lector** (`ListsReader`, cambio `redesign-lists-phase2`): las fuentes 2–4 de abajo son **pestañas**, en ese
orden y solo las que tienen contenido (con sesión, lo de la gente que sigues primero y abierta). Cada lista es una **fila**
(`ListRow`): mosaico de 64 px (56 en el teléfono), título, dueño · fecha y una línea con tipo, elementos y **guardados en todas las
pestañas** (`saveCount`, que ahora traen las tres fuentes), con Guardar de 44 px con sesión; «Ver más» pagina cada pestaña. Lo
que ya está en Destacadas no se repite en las pestañas; entre pestañas sí puede, porque solo se ve una. Desde `lg`, a la derecha,
la **vista previa** (`ListPreview`) de la lista elegida: mosaico, tipo, título, dueño, fecha, descripción, guardados, «Abrir la
lista» y Guardar, y los primeros 8 elementos numerados. La primera llega resuelta en el servidor (`getUserListDetail`); al elegir
otra fila (clic primario sin teclas o Enter; Ctrl/Cmd + clic abre la lista) se piden sus elementos a
`GET /api/users/{username}/lists/{listId}` con caché por id, con esqueleto mientras llegan y un aviso con enlace si fallan. En el
teléfono no hay vista previa: la fila abre la lista. Sin JavaScript, las filas son enlaces y se ve la primera pestaña.

Fuentes, en este orden:

1. **Destacadas** — solo las listas **editoriales oficiales publicadas** de `@exploracion`
   (visibles, no retiradas), de la más recientemente publicada a la más antigua, sin filtrar por tipo de entidad.
   Rail sin paginación. Las listas vacías se omiten (siguen visibles en su perfil y por enlace).
   Las **colecciones** de Explorar no entran aquí, ni las generadas por plantilla ni las curadas con fila en
   `user_list_featured` (ADR 0038): una colección es contenido de la plataforma y se recorre en
   `/explore/collections`, no entre las listas de la comunidad. El encabezado de la sección enlaza allí. Forma
   (`redesign-lists-phase3`): la primera es un **exhibidor** (`FeaturedExhibit`) a todo el ancho, con hasta cuatro carátulas como
   fundas en abanico (círculo en listas de artistas; silueta sin carátulas), la insignia oficial, el título en grande, la
   descripción, sus **primeros cuatro elementos** con artista (tres en el teléfono; resueltos en el servidor con
   `getUserListDetail`, y sin ellos si fallan), «Abrir la lista», Guardar y los conteos; las demás, exhibidores compactos en una
   fila de hasta tres. Las demás fuentes (2–4) son pestañas del lector, abajo.
2. **De la gente que sigues** — listas visibles (`public` o `followers`) de usuarios que el
   lector sigue, recientes primero, sin las vacías (aparecen con su primer ítem). Solo con sesión; `GET /api/lists/from-following` responde
   `401 AUTH_REQUIRED` sin ella.
3. **Populares** — listas públicas con al menos `MIN_POPULAR_SAVES` (2) guardados, ordenadas por conteo agregado de guardados, sin las
   colecciones generadas por plantilla. Con un solo guardado la sección prometía una popularidad que una única persona no sostiene;
   si ninguna llega al mínimo, la sección no se muestra. Vitrina, no ranking: "N guardados" en la tarjeta, sin posiciones.
   `GET /api/lists/popular`.
4. **Recientes** — el descubrimiento cronológico de `list-discovery`, ahora accesible sin
   sesión (`GET /api/lists/discover` pasó a público). La pestaña "Descubrir" de `/me/lists`
   se conserva y comparte servicio. Las listas vacías no se descubren (ni aquí, ni en la búsqueda u
   orden de `/lists`, ni en "Descubrir"): aparecen con su primer ítem; el filtro va en SQL. Sin filtros, tampoco las
   colecciones generadas por plantilla de `@exploracion` (`notGeneratedCollectionCondition`): son contenido de Explorar y llenaban "lo
   último que publicó la comunidad"; solo una búsqueda por texto (`q`) las encuentra: un cambio de orden o de tipo sin texto, no
   (`redesign-lists-page`). En sus tarjetas, `generated` (plantilla y período) da el título del idioma y el enlace directo a
   `/explore/collections/…`, con la plataforma como dueña (`presentList`, como en las guardadas).

**Sin riel** (`redesign-lists-phase2`; antes `ListsContextRail`, `redesign-lists-page`): con sesión, **Tus listas**
(`ListsYourLine`) es una franja bajo la frase de entrada: a la izquierda, el mosaico y el título de la lista propia con actividad más reciente («Sigue con tu última lista»; antes una línea mono en la que rótulo, lista y accesos se leían iguales), y a la derecha los accesos; retoma la lista propia con actividad más reciente
(`getMostRecentEditedList`, el criterio de "Retoma una lista" de Inicio) y enlaza a `/me/lists` y a las guardadas; sin listas,
invita a crear la primera. Sin sesión, la banda **Arma tus propias listas** (`ListsSignUpBand`) va después del lector.

**Para completar** (`ListsToComplete`, cambio `separate-lists-to-complete`; antes una pestaña del lector, donde perdía
protagonismo y desaparecía al filtrar por tipo): una **sección propia** tras Destacadas y antes del lector, porque completar una
lista es una acción y no otra forma de descubrir listas. Encabezado con una frase que explica qué es completar una lista y «Ver
todas» → `/caminos`; hasta 4 **tarjetas con acción** (tira de cuatro carátulas, título, dueño, "N personas la están completando" y
el botón «Completarla», que lleva a su lectura en `/caminos`), en 4 columnas desde `lg`, 2 desde `sm` y fila táctil en el
teléfono. Las listas de `/caminos` son siempre de álbumes, así que en el modo explorar la sección se ve encima del lector con el
tipo «Todas» o «Álbumes» y, con texto, solo las que lo contienen en el título (`matchToComplete`, en memoria sobre las 8 que trae
`discoverCaminos`; sin distinguir mayúsculas ni acentos); con «Artistas» o «Canciones» se omite. Sola no evita el estado vacío
global. Con ninguna sección con
contenido, el estado vacío ofrece crear la primera lista o iniciar sesión para crearla.

**Cabecera.** Junto al título, con sesión, el botón **Crear lista**: lleva a `/me/lists?new=1`, que abre el formulario de nueva
lista ya desplegado (sin sesión no se muestra).

Tarjetas (`redesign-lists-page`): **estantería** (`ListCard` `layout="shelf"`, `ListsGrid cols="shelf"`, 2 columnas en móvil y hasta
4): el mosaico arriba a todo el ancho y el título (hasta dos líneas), tipo, conteo y dueño debajo, con Guardar flotando sobre el
mosaico (44 px en móvil). El mosaico usa 1, 2, 3 o 4 imágenes según las que haya, sin discos de relleno: con tres, una grilla de 2×2
con una cuarta celda "+N" (o el ícono del tipo) en vez de recortar la primera a 1:2. En una lista de artistas muestra sus fotos en
círculo (`enrichLists`: foto no retirada del artista). La marca "Oficial" va en su propia línea, sobre el título. Una sola Destacada
es una **portada**: mosaico de 160 px y los primeros nombres de la lista (`previewNames`, solo en destacadas).

Servicios en `src/services/lists/community.ts` (Destacadas / Populares / De seguidos) y
`discovery.ts` (Recientes). El conteo agregado de guardados (`saveCountsFor`) se apoya en
`idx_list_save_list`, sin migración.

**Conteo de guardados — decisión revisada.** El **número agregado** de guardados de una
lista de audiencia `public` es dato público: se muestra en las tarjetas de `/lists` y en el
detalle de lista (propio y ajeno). La **identidad** de quién guardó sigue siendo privada —el
guardado individual es un marcador privado por `(saver, list)`—. El conteo de listas
`followers` / `private` no se muestra salvo a su dueño. "Populares" ordena por ese conteo
pero sin posiciones numeradas ni distintivos de "top": es una vitrina, no un leaderboard.

#### Rediseño en tres fases (auditoría del 2026-11-21, mockups en `mockups/lists-2026-11/`)

Se eligió la propuesta «B · Lector» con el exhibidor y la banda de «A · Cajones».

- **Fase 1** (`redesign-lists-phase1`): mismo contenedor que Inicio y Explorar (`max-w-[88rem]`, márgenes fluidos), título de
  40–64 px con una frase de entrada (`lists.community.intro`), secciones con el encabezado de página (`SectionHeader size="page"`,
  30–40 px) y el toolbar descrito arriba. El riel sigue a la derecha.
- **Fase 2** (`redesign-lists-phase2`): el lector. Filas con autor, tipo, elementos y guardadas; pestañas (De la gente que sigues con sesión,
  Populares, Recientes, Para completar); vista previa fija desde `lg` (la primera lista resuelta en el servidor, las demás con
  `GET /api/users/{username}/lists/{listId}` al elegirlas); en el teléfono las filas abren la lista; se retira el riel.
- **Fase 3** (`redesign-lists-phase3`): el exhibidor de Destacadas (arriba); la banda «Arma tus propias listas» (`ListsBand`) con
  la superficie de la página y una pila de tres fundas de las listas que se muestran; el estado vacío global con la misma banda
  (crear la primera lista o iniciar sesión), y el «sin resultados» del modo explorar dentro del lector, con «Limpiar filtros» y,
  si hay un tipo elegido, «Buscar en todos los tipos» (quita solo `type`). Con esto el rediseño en tres fases queda completo.

### Decisiones abiertas

- Si "Duplicar / derivar lista" entra en una iteración posterior de la sección.
- Si el reordenamiento de ítems suma una dependencia de drag-and-drop (hoy ↑/↓ por teclado).
- Si la pestaña "Descubrir" de `/me/lists` se reduce a un deep-link a `/lists` una vez que
  la superficie pública tenga tráfico.

### Ideas futuras (backlog, no comprometidas)

- **Listas rankeadas vs. sin orden:** toggle de presentación para mostrar la lista numerada
  (ranking) o como colección sin jerarquía. El orden manual de ítems ya existe; esto es solo
  cómo se presenta.
- **Clonar / derivar una lista ajena:** partir de una lista pública como base de una lista
  propia, con atribución visible al autor original.
- **Listas colaborativas:** propiedad compartida entre varios usuarios (varios editores,
  reglas de permiso, resolución de orden). Explícitamente fuera de v1 del modelo de datos.
- **"Lista de la semana" / destacados de la comunidad:** curaduría editorial o por señal
  social agregada, mostrada en Descubrir. Debe evitar convertirse en ranking competitivo.
- **Nota por ítem dentro de una lista:** un campo corto por elemento ("por qué está acá"),
  visible en el detalle.
- **Portada elegible por el dueño:** en vez del mosaico automático, el dueño elige una
  carátula destacada o un tono como imagen de portada única de la lista. Refinamiento
  posterior del mosaico, no reemplazo.
- **Listas mixtas:** más de un tipo de entidad por lista (hoy: un solo tipo, decisión
  cerrada en `add-favorites-and-lists`).
- **Exportar / compartir fuera de la app:** enlace público con OpenGraph propio, export a
  texto plano.
- **Scrobbling → lista automática:** listas derivadas de la actividad ("lo más escuchado
  este mes"), condicionado a scrobbling automático (Fase 6) y sin caer en gamificación.

## Detalle de lista (cambio `rework-list-detail`)

**Estado:** ✅ Implementado. El detalle `/me/lists/[listId]` deja de ser una única
presentación fija y pasa a ser un apartado de **gestión interna** de los ítems ya agregados y
de lectura. Se agrega además la vista de lectura de una lista ajena, que no existía como
página. Mantiene el mundo visual vigente ("The Vinyl Listening Room") y los principios de
producto.

El **alta de ítems no se toca**: sigue siendo la acción contextual "Añadir a lista" de las
páginas de artista/álbum/canción. Se probó un buscador de catálogo embebido en el detalle y
se descartó (flujo confuso, búsqueda fría de MusicBrainz lenta, rodeo indirecto para
canciones al no existir búsqueda de `recording`).

### Alcance entregado

- **Tres modos de visualización de los ítems**, conmutables y aplicables por igual a listas
  de artistas, álbumes o canciones:
  - **Detallada:** fila con carátula, título, artista y controles de gestión.
  - **Índice:** filas de texto densas para escanear y reordenar listas largas.
  - **Gráfico:** pared de carátulas donde predomina lo visual.
  - La preferencia de modo es **global por visitante** (`localStorage`, sin tocar servidor
    ni afectar a otros), con `detailed` por defecto.
- **Gestión interna de ítems** para el propietario en los tres modos: reordenar (↑/↓ en
  Detallada e Índice, barra de selección en Gráfico), **mover al principio / al final** y
  quitar en dos pasos.
- **Gestión de metadatos:** "Editar" y "Eliminar lista" en un grupo discreto de la
  cabecera; `entityType` visible como dato de sólo lectura; línea de metadatos con
  audiencia, tipo, conteo, fecha y "Fijada".
- **Vista de lectura de lista ajena** `/<locale>/users/[username]/lists/[listId]`: mismo
  cuerpo de tres modos sin controles de gestión (en una lista de álbumes, cada disco lleva el menú
  "…" de acciones del disco — cambio `extend-album-quick-actions` — para guardarlo en Pendiente o
  en tus listas sin salir), atribución al dueño, tiempo relativo y la
  acción Guardar/Seguir. Cierra los enlaces que Descubrir, Guardadas, el feed, los perfiles
  e Inicio ya apuntaban ahí.
- **Carátula representativa para ítems de canción:** cada `recording` se enriquece con la
  carátula de un álbum representativo que la contiene, para que el modo Gráfico y el mosaico
  de la tarjeta no queden siempre como siluetas de disco.

Sin dependencias nuevas. Sin endpoints nuevos. Sin cambios de esquema.

### Fuera de alcance — cuándo conviene abordarlo

El criterio es el principio de producto "crecimiento por uso real": no se construye para una
escala o una necesidad que todavía no se observó.

**Por cercanía al cambio (pronto, riesgo bajo — completan lo recién entregado):**

- **Rating del autor inline en el modo Detallada:** mostrar la valoración del autor de la
  lista junto a cada ítem. ~1–1.5 unidades de trabajo, sin migración, reusa `StarRatingValue`
  y una función batch de ratings nueva (hoy `getRatings` es de a uno). Es lo más "Letterboxd"
  del backlog; buen candidato para la iteración siguiente.
- **Toggle rankeada / sin orden:** presentación de la lista como ranking numerado o como
  colección sin jerarquía. Pura presentación (interactúa con el badge de Nº del modo
  Gráfico). Gatillo: la primera lista sin jerarquía real ("shoegaze esencial", "regalos").
  Cuidar que no se lea como métrica competitiva.

**Por señal de usuarios (esperar un pedido concreto o evidencia de workaround manual):**

- **Nota por ítem** ("por qué está acá"): campo corto por elemento, visible en el detalle.
  Requiere columna nueva + API por ítem. Gatillo: descripciones de lista que en realidad
  hablan de ítems puntuales.
- **Portada elegible por el dueño:** en vez del mosaico automático, el dueño elige una
  carátula o un tono. Requiere columna nueva + selector. Gatillo: volumen de listas que haga
  ver el mosaico automático como genérico o repetido.
- **Duplicar / derivar una lista ajena** con atribución al autor original. Requiere semántica
  de copia + campo de procedencia. Gatillo: gente recreando a mano listas que vio en
  Descubrir; depende de que Descubrir tenga tráfico real.

  Nota: nota-por-ítem y portada-elegible tocan las tablas de listas — conviene una sola
  migración para los dos, no una cada uno.

**Por fricción medida (esperar dolor real y repetido; traen dependencia o backend grande):**

- **Drag-and-drop para reordenar:** reemplazaría ↑/↓ y la barra de selección. Suma
  dependencia y un costo alto de accesibilidad (DnD por teclado). Gatillo: quejas repetidas
  sobre ↑/↓ en listas de 30+ ítems. Es el que más conviene diferir.
- **Buscador de catálogo embebido en el detalle** (para agregar ítems sin ir a la página de
  catálogo): se implementó y se retiró por el flujo pobre. Volvería a tener sentido junto con
  un **endpoint de búsqueda de canciones** (búsqueda + ingesta de `recording` en MusicBrainz),
  que hoy no existe y obliga al rodeo álbum → tracklist. Backend real, cambio propio. Gatillo:
  pedidos concretos de agregar desde el editor.

**Regla:** el grupo 1 entra en la próxima iteración; el grupo 2 espera un pedido; el grupo 3
espera una métrica. Nunca "por las dudas". Y ninguno de estos debía entrar en
`rework-list-detail`: ya tenía 6 piezas y sumar más subía el riesgo de la entrega sin
acelerar el aprendizaje.

### Decisiones abiertas heredadas

- Si el reordenamiento suma drag-and-drop (hoy ↑/↓ + barra de selección) — ver arriba.
- El resto de decisiones abiertas de `rework-lists-section` sigue vigente.