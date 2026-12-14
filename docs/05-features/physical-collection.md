# Colección física

**Fase 5 · cambios `add-physical-collection`, `rework-collection-section` y
`add-collection-wishlist` · Estado: ✅ implementado**

Opción por álbum para declarar y presumir el coleccionismo en soporte físico. En la página propia
`/me/collection` es **la estantería personal** (tres modos de vista, toolbar de búsqueda / orden /
agrupación, edición de cada copia y cambio de audiencia en lote); en el perfil ajeno se hereda esa
estantería en modo lectura. Decisión de producto en `00-product/product_philosophy.md` §6.6; plan
de diseño y alcance de la sección en `openspec/changes/archive/*-rework-collection-section/`.

## Modelo

Una **entrada de colección** (`collection_entry`) representa una copia física de un álbum
(`release_group`) que el usuario posee:

- **Formato** (obligatorio): `vinyl` · `cd` · `cassette` · `other`. Conjunto cerrado. Los
  formatos digitales quedan deliberadamente fuera: la colección modela medios físicos.
- **Atributos de edición** (cero o más): vocabulario cerrado y curado (ver abajo). Son
  *descriptores* de una cualidad de la copia, no afirmaciones de identidad de catálogo.
- **Nota** (opcional, ≤140 caracteres): texto libre para lo que el vocabulario no captura
  (detalle de prensado, arte de portada, número de catálogo, estado de la copia). La
  plataforma no la interpreta, valida ni sugiere.
- **Audiencia**: `private` · `followers` · `public`, default `followers` (mismo patrón que
  favoritos y diario). Configurable después de crear.

**Grano por álbum + copia.** No es un toggle idempotente: cada alta crea una entrada nueva.
Un usuario puede tener **varias entradas para el mismo álbum**, con el mismo o distinto
formato, para representar copias distinguibles (el vinilo y el CD; dos ediciones del mismo CD
con portada distinta).

Formato y atributos son 100% dato del usuario: el catálogo no modela soporte físico
(`release` es "edición" — original/remaster —, no vinilo/CD).

## Vocabulario de atributos (congelado)

| Grupo | Valores |
|---|---|
| Edición | `limited-edition`, `numbered`, `first-press`, `reissue`, `remaster`, `anniversary-edition`, `deluxe-edition` |
| Soporte / prensado | `colored-vinyl`, `picture-disc`, `180g`, `gatefold`, `box-set` |
| Región | `regional-edition` (el detalle — "japonesa", "UK" — va en la nota) |
| Contenido | `bonus-tracks`, `extra-disc` |
| Otro | `signed`, `promo` |

Fuente única: `src/services/collection/vocabulary.ts`. Ampliarlo requiere una migración que
altere el `CHECK` de `collection_entry.attributes` (ver `drizzle/0012_physical_collection.sql`).

Los atributos de soporte de vinilo (`colored-vinyl`, `picture-disc`, `180g`, `gatefold`) solo van con el
formato vinilo: el formulario no los ofrece con otro formato y, desde `refine-collection-page-phase1`, el
servicio rechaza la combinación (`VALIDATION_ERROR`) y los quita si una edición cambia solo el formato. Una
copia heredada con la combinación incoherente se corrige al editarla: el formulario avisa ("«Vinilo de
color» es solo para vinilo. Se quitará al guardar.") y guarda sin el atributo.

## Superficies

- **Página de álbum**: acción autenticada "Agregar a la colección" (selector de formato,
  selección opcional de atributos, nota opcional; formulario compartido `CollectionEntryForm`).
  Debajo, las copias propias ya registradas para ese álbum, cada una con acción de quitar. No
  bloquea la carga del contenido musical. **Es la única vía de alta** — no hay buscador de
  catálogo embebido en `/me/collection` (ver "Fuera de alcance").
- **`/me/collection`** (rework `rework-collection-section`): la estantería personal.
  - **Encabezado** (`redesign-collection-header-toolbar`): título, una línea de descripción y
    **"Añadir copia"**, que abre el diálogo de acciones rápidas del Header ya en la acción Colección
    (al guardar, el diálogo avisa y la estantería se recarga). Debajo, las pestañas **Tengo N** /
    **Busco N** con el total sin filtros de cada una; la cifra de la pestaña abierta sigue a lo que
    se quita, se deshace o se agrega (el estante la informa a `CollectionTabs`).
  - **Retrato por formato que filtra**: segmentos `Todo 13 · Vinilo 3 · CD 10`
    con las cifras de `counts` (ignoran el filtro de formato); tocar uno filtra y uno sin copias
    no se muestra, salvo que sea el elegido (`polish-collection-page`). El segmento y el modo de
    vista elegidos usan un estado neutro: el ámbar queda para la pestaña activa. Reemplaza la línea de texto y el selector de formato. Sin barras de
    progreso ni "pendientes".
  - **Tres modos de visualización a elegir** — Vitrina (copias como objetos, antes "Estantería"; el
    valor guardado sigue siendo `shelf`), Lista detallada,
    Índice —, con preferencia local por visitante (`localStorage`), global (misma mecánica que el
    detalle de lista). Ante la ausencia de carátula, silueta de disco.
  - **Vitrina** (`redesign-collection-vitrina-phase1`): cada copia se dibuja como el objeto que es
    (`CollectionObject`), apoyada en una repisa continua y alineada por la base: funda con el disco
    asomado (vinilo), caja con lomo (CD, más chica), caja vertical (casete) o funda sola (otro). El
    primer atributo que corresponde al formato va como pegatina, con "+N"; el pie dice el título
    (enlace al álbum), "artista · año" y el formato. Un vinilo de color usa un petróleo fijo porque no
    se guarda su color; un picture disc muestra la carátula en el disco.
  - **Ficha de la copia** (`CollectionCopySheet`): tocar el objeto abre una hoja lateral con el
    objeto en grande, formato, edición completa, nota, fecha de alta y audiencia, más "Ver álbum" y
    "Editar copia". En una colección ajena no muestra audiencia ni edición. No va en la URL.
  - **"Revisar edición"**: una copia heredada con un atributo que no va con su formato (un CD con
    "Vinilo de color") lo avisa en el pie y en la ficha, solo a su dueño; ese atributo no llega a la
    pegatina.
  - **Toolbar** en una sola fila: buscador con debounce (título de álbum **o** artista
    acreditado), Edición (atributo), Agrupar (sin agrupar —default— / por artista / por formato /
    por fecha de alta) y Orden (recencia / alfabético / artista / formato), con la etiqueta dentro
    de cada selector, y al final el conmutador de modo y "Seleccionar". En pantallas angostas
    Edición, Agrupar y Orden quedan detrás de **"Filtros"**, que muestra cuántos hay activos. Los filtros se escriben en la URL con
    `history.replaceState` cuando difieren del default (sin historial ni recarga) y la página los
    lee al cargar; la pestaña Busco hace lo mismo con su búsqueda y orden.
  - **Gestión** (`redesign-collection-views`): cada copia tiene un menú **`⋯`** con "Editar copia…",
    las tres audiencias y "Quitar" (en la Vitrina, sobre el objeto; en Lista detallada,
    además, una insignia con la audiencia que abre el mismo menú). La edición se abre en una
    **hoja lateral** (a la derecha en pantallas anchas, desde abajo en móviles) con el mismo
    formulario que el alta y los atributos agrupados (Edición, Soporte, Región y contenido, Otros);
    guarda de forma optimista. "Quitar" ofrece **Deshacer** durante 6 s (vuelve a crear la copia
    con los mismos datos: es una entrada nueva y su fecha de alta cambia); el quitado se anuncia a
    lectores de pantalla y, si falla, el error aparece junto a esa copia. Modo "Seleccionar" +
    barra fija en una fila: "Seleccionar todo" (lo cargado), cambio de audiencia en lote y
    **quitar en lote con confirmación** (sin deshacer; una baja por copia, como en Favoritos); en
    ese modo tocar el objeto marca la copia (sin abrir su ficha) y la marcada se resalta.
  - **Vistas** (`redesign-collection-views`): una copia privada lleva un candado en la Vitrina. Lista detallada usa filas compactas separadas por una línea, con "formato ·
    atributos" en una línea de texto, "Añadida el …" y la audiencia como ícono discreto salvo la
    Privada, que conserva nombre y ámbar (`polish-collection-page`; igual en Busco); el Índice es una
    tabla (#, Álbum, Artista, Formato, Edición, Añadida, acciones).
  - **Página** (`refine-collection-page-phase1`): `max-w-6xl` (como Valoraciones; también en la
    colección ajena) con el título a la izquierda, como las demás páginas propias; el modo de vista no salta (marcador neutro hasta leer la
    preferencia); el Índice muestra los controles en la fila, sin ocultarlos hasta el hover; en
    Lista detallada agrupada por artista la fila no repite el artista; con puntero grueso los
    controles miden 44 px; las seis primeras carátulas cargan con prioridad.
- **Perfil de usuario** (`/users/[username]`): la misma estantería en **modo lectura** (sin
  toolbar, sin edición, sin selección; el conmutador de modos sí está disponible), filtrada por
  la matriz de visibilidad (bloqueo, perfil privado, relación de seguimiento) aplicada a la
  audiencia de cada entrada. Sin permiso, la sección no revela si el usuario tiene colección. No
  hay ruta `/users/[username]/collection` dedicada (igual criterio que favoritos).

## API

`POST/GET/PATCH /api/me/collection`, `PATCH/DELETE /api/me/collection/{entryId}`,
`GET /api/users/[username]/collection`. El `PATCH` a nivel colección es el cambio de audiencia en
lote (`{ ids, audience }`); los dos `GET` aceptan `q` / `sort` / `group` y devuelven `counts` por
formato. Detalle en `04-api/contracts.md`. Código de error propio: `COLLECTION_ENTRY_NOT_FOUND`
(`04-api/errors.md`).

## Wishlist (deseados) — `add-collection-wishlist`

Señal prospectiva paralela ("quiero conseguir este álbum, no lo tengo"), en tabla propia
`wanted_entry` — no un flag en `collection_entry` — porque el grano difiere: una entrada de
colección es una copia real con formato **obligatorio**; una entrada de deseo es una variante
querida con formato **opcional** (`null` = "cualquier formato"). Mismo vocabulario cerrado de
formato/atributos que la colección, y misma nota libre opcional (≤140 caracteres). Sin lectura
por `username` ni superficie en el perfil. Desde `expand-feed-coverage` (2026-10-06, migración
`0061`) cada entrada tiene **audiencia** (`private`/`followers`/`public`), que solo decide si su
alta aparece en el **feed de seguidos** (`kind: "wanted"`): las entradas anteriores quedaron
`private` (era la visibilidad que ya tenían) y las nuevas nacen con la audiencia por defecto del
usuario o, sin preferencia, `followers` — igual que la colección, el alta no pregunta. La
audiencia se ve en cada entrada (página de álbum y pestaña "Busco") y se edita desde el panel de
edición de la pestaña "Busco". "Aplicar a lo existente" (`default-audience`) no toca la
wishlist. Además, el conteo anónimo "lo buscan" del álbum, con umbral, cuenta todas las entradas
con independencia de su audiencia (ver `01-domain/business-rules.md`). Tener un
álbum en la colección y quererlo en la wishlist no son mutuamente excluyentes: ninguna operación
bloquea ni deduplica contra la otra.

**Nombres en la interfaz** (cambio `redesign-album-page`): la wishlist se presenta como
**"En tu búsqueda"** ("La busco", "Lo busco") y, en el agregado de la comunidad del álbum,
**"lo buscan"**; la colección, como **"Lo tenés"** y **"lo coleccionan"**. El verbo "querer"
queda fuera para no confundirse con **Pendiente** (want-to-listen). Los identificadores de
código, la tabla `wanted_entry` y la API no cambian.

- **Página de álbum**: la línea de colección del panel "Tu relación" abre la gestión, que
  bifurca en un selector "La tengo" / "La busco" antes de mostrar el formulario
  correspondiente — no dos botones separados. "La busco" permite declarar una o varias variantes deseadas (formato + atributos) en una sola
  operación en lote (1 a 10, transacción atómica).
- **Menú "…" de una ficha de álbum** (`AlbumCard`, Explorar): alta rápida "Lo busco" (una entrada
  sin formato, un click, sin formulario) y "Ya la tengo" (deep-link `?collection=have` que abre la
  página de álbum ya en el flujo de "La tengo"). Desde `extend-album-quick-actions` van como
  acciones extra del menú de acciones del disco compartido, junto a "Ver en listas".
- **`/me/collection`**: segunda pestaña "Busco" (`?tab=wanted`) junto a la existente, con su
  total en la pestaña y la barra en una fila (buscador + Orden). A
  diferencia de "Tengo", es una lista simple con búsqueda y orden (recencia/alfabético), sin los
  tres modos de visualización, filtro por formato/atributo, agrupación ni cambio de audiencia en
  lote — ver `openspec/changes/add-collection-wishlist/design.md` (decisión D5) para el porqué de
  no replicar esa superficie completa en la v1. Es también la única vía para **editar** una
  entrada de deseo ya creada (formato, atributos, nota) — en particular las creadas sin formato
  desde el alta rápida del menú "···" — ya que ni la página de álbum ni ese menú ofrecen edición,
  solo alta y baja (mismo criterio que la colección: la edición vive en `/me/collection`). Desde
  `refine-collection-page-phase1`, quitar ofrece **Deshacer** igual que en Tengo, los controles de
  cada fila tienen el mismo estilo que los de Tengo y "Cualquier formato" se muestra como texto
  secundario, no como un dato en caja. Desde `redesign-collection-views` la fila es compacta como la Lista
  detallada de Tengo ("Buscas: …"), con el mismo menú `⋯` y la misma hoja de edición; muestra **"Ya tienes: CD ·
  Remasterizada"** cuando el álbum ya está en la colección (`owned` en la API) y ofrece **"Lo conseguí"**, que pasa la
  variante a Tengo (ver `01-domain/business-rules.md`).

### API de la wishlist

`POST/GET /api/me/collection/wanted`, `PATCH/DELETE /api/me/collection/wanted/{entryId}`. El
`POST` acepta un lote de 1 a 10 variantes por álbum en una sola operación atómica; el `PATCH`
edita formato (`null` = "cualquier formato"), atributos o nota de una entrada existente, desde la
pestaña "Quiero". Detalle en `04-api/contracts.md`. Código de error propio:
`WANTED_ENTRY_NOT_FOUND` (`04-api/errors.md`).

### Fuera de alcance de la wishlist (v1)

- Superficie en el perfil ajeno. (La audiencia por entrada llegó en `expand-feed-coverage`, solo
  para el feed.)
- ~~Mover una entrada de la wishlist a la colección con un click ("ya la conseguí")~~: llegó en
  `redesign-collection-views` ("Lo conseguí").
- Contador social ("cuántas personas quieren este disco") y notificaciones de disponibilidad.
- Paridad completa de vistas/filtros/agrupación con la pestaña "Tengo".

## Fuera de alcance

### De la v1 (`add-physical-collection`) — todavía vigentes

- ~~Aparición en el feed de actividad~~ — resuelto en `expand-feed-coverage`: cada alta con
  audiencia `followers`/`public` es una entrada `kind: "collection"` del feed (con el formato,
  sin la nota), que reemplazó a la franja de eventos ambiente.
- **Modelar identidad de release** (sello, país, número de catálogo, barcode, bonus tracks
  estructurados, matching contra MusicBrainz). Es un proyecto de catálogo aparte; la nota
  libre cubre ese detalle como texto opaco.
- **Imágenes de portada por entrada** (upload de usuario, Cover Art Archive). V1 usa la
  portada del `release_group` que ya se resuelve.
- Filtros booleanos de varios atributos combinados (v1 filtra por un solo atributo).
- Racha, contadores de completitud o cualquier mecánica de juego sobre la colección.
- Colección sobre artista o canción: el objetivo es fijo (álbum).
- **Contador de coleccionistas por álbum** (estilo Discogs "N personas tienen este disco").
  Idea válida pero diferida — depende de densidad de colecciones y del cálculo robusto
  anti-sockpuppet de `product_philosophy.md` §6.2. Anotada en `product_philosophy.md` §7 con
  las decisiones de diseño ya identificadas: contar **`DISTINCT user_id`, nunca entradas**
  (sin tope de entradas por `(usuario, álbum)`, un `COUNT(*)` lo infla una sola cuenta), solo
  `audience = 'public'`, suavizar N bajo. Change aparte cuando haya datos.
- **Tope de entradas por `(usuario, álbum)`.** Hoy no hay ninguno — el grano "varias copias"
  es deliberado. Un tope blando (ej. máx. 10) queda anotado en §7 como posible endurecimiento
  a evaluar junto con el contador de coleccionistas.

### De `rework-collection-section` — con criterio de cuándo abordarlo

- **Descubrimiento social de colecciones** (pestaña "Colecciones de quienes seguís" o
  "Descubrir coleccionistas"). Se decidió en shape que la colección es el espacio personal,
  contrapeso de la sección de listas (ya volcada a lo social). Reabrir **si** el perfil por sí
  solo demuestra ser insuficiente para descubrir colecciones y hay pedido concreto — sería una
  capacidad nueva con endpoint propio, análoga a `list-discovery`.
- **Buscador de catálogo embebido / alta desde `/me/collection`.** Se descartó en el detalle de
  lista (`rework-list-detail`) y se mantiene el criterio: el alta es desde la página del álbum.
  Reabrir solo ante pedido concreto del usuario (ver memoria `list-detail-scope`).
- **Contador "N personas tienen este disco"** — sin cambios respecto de la v1: sigue diferido
  por depender del cálculo anti-sockpuppet.
- **`group=artist` con conteo exacto por sección.** La agrupación por artista secciona sobre lo
  cargado y el conteo de cada sección es el de las entradas visibles (el orden estable mantiene
  cada artista contiguo). Un agregado `counts` por artista server-side es un incremento posterior
  si la aproximación molesta en uso real.
- **Índice funcional para `q` / `sort` sobre el título/artista coalescido.** A volumen de
  colección de un usuario el scan es barato; si aparece presión, un índice es un cambio aislado
  y transversal a los buscadores de listas, favoritos y diario.
