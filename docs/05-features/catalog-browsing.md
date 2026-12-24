# Catálogo navegable — buscar → artista → álbum

**Fase:** 3 (roadmap). **Estado:** especificado, backend completo y validado — ver
`02-architecture/frontend-plan/` para la implementación de frontend en curso.

Este documento describe el comportamiento del feature desde la perspectiva del producto:
qué ve y qué puede hacer un usuario, en qué estados, y qué casos límite existen. El
contrato técnico exacto vive en `04-api/contracts.md`; las reglas de negocio subyacentes
(identidad de artista, remaster vs. versión nueva, ediciones) en `01-domain/business-rules.md`.

## Alcance de la Fase 3

Solo lectura, sin cuenta de usuario. El flujo completo:

```
Buscar en el catálogo → Resultados → Perfil de artista / Álbum (tracklist + créditos)
```

La vista de detalle de canción quedó fuera de esta fase (Camino A,
`02-implementation-plan.md`, Etapa 3.5); se construyó después — ver "3b. Detalle de canción"
más abajo (cambios `rebalance-catalog-detail-pages` y `redesign-song-page`).

## 1. Buscar en el catálogo

El usuario elige un **tipo** (Artistas, Álbumes, Canciones o Usuarios) y escribe un texto;
`/search?type=<tipo>&q=<texto>` muestra las coincidencias **de ese tipo** y la persona elige
cuál abrir. La búsqueda no ingiere discografía: combina la base local con una sola request a
MusicBrainz por tipo (ninguna en Usuarios), persiste los candidatos aún no vistos como stubs
y ordena de forma determinista (locales cacheados → resto de locales → solo-MusicBrainz por
score, coincidencia exacta al tope de su grupo). El campo del Header siempre navega a
`/search?q=<consulta>` (tipo Artistas).

**Estados:**
- **Resultados** — lista de candidatos; cada fila enlaza directo a `/artist/<id>` o
  `/album/<id>`. Un artista o álbum todavía no ingerido se trae **en la vista destino**,
  con su propio estado de carga — la página de resultados nunca habla de "primera
  importación".
- **Canciones** — el grupo canción+artista resuelto lista los álbumes que la contienen y
  ofrece un enlace directo **"Ver canción"** a `/song/<id>` (cambio `link-song-from-search`);
  las demás canciones con ese título abren su propia búsqueda.
- **Sin coincidencias** — lista vacía (`200`, no error): estado vacío propio, que ofrece el
  mismo texto en los otros tipos.
- **Carga** — mientras la página resuelve el `q` de la URL, un `<Suspense>` dentro de la
  página muestra el skeleton de la lista (`SearchResultsSkeleton`) y el formulario queda
  deshabilitado. Al refinar una búsqueda ya resuelta, los resultados anteriores siguen
  visibles hasta que llegan los nuevos. `/search` y `/search/advanced` no llevan
  `loading.tsx`: con uno, la navegación a la misma ruta con otro query podía quedar colgada
  (ADR 0068).
- **Error** — solo si MusicBrainz falla y no hay ninguna coincidencia local
  (`INTERNAL_ERROR`): recuperable, con reintento. Distinto de "sin coincidencias".

Los homónimos ("Poison" glam vs. thrash) aparecen como filas separadas con su
disambiguation — la ambigüedad la resuelve el usuario, no `artists[0]`.

**Relevancia y estados (cambio `refine-search-results-phase1`).** En Álbumes y Canciones, con la misma coincidencia y
actividad, lo de un artista ya explorado en la plataforma (discografía sincronizada) va antes que los homónimos que solo
trajo la búsqueda, y en Álbumes su disco de estudio antes que sus otros tipos: `the wall` pone primero el álbum de
Pink Floyd aunque la primera página de MusicBrainz no lo traiga. Con un error de tipeo (ningún resultado cubre todas las
palabras: `pink floid`), un aviso "¿Quisiste decir Pink Floyd?" va sobre la lista. Sin coincidencias, la página dice
qué no coincidió, ofrece "¿Quisiste decir …?" desde el catálogo propio (trigramas, sin consultar MusicBrainz), consejos, los otros tipos y
la búsqueda avanzada, sin pastillas de filtro; si un filtro vació la lista, ofrece "Quitar filtros". Si MusicBrainz no
responde y no hay nada local, lo dice en lugar del error genérico. La pestaña se titula "«texto» en tipo · Buscar".

**Encabezado y portada (cambio `refine-search-results-phase2`).** Con una consulta, el título y la etiqueta quedan
para lectores de pantalla, campo y botón van en una fila (también en móvil), "Búsqueda avanzada →" es un enlace bajo el
campo y unas pestañas de tipo (Artistas · Álbumes · Canciones · Usuarios) reemplazan a "Buscar «x» en:". La cifra es
exacta hasta 1.000 y "más de 1.000" por encima. En móvil, categoría y década de Álbumes se pliegan tras "Filtros · N".
Mientras llega MusicBrainz, el aviso va bajo las filas locales con dos filas de esqueleto. Sin consulta, la portada
muestra las búsquedas recientes como pastillas, "Prueba con" (hasta 4 artistas y 4 discos con más personas que los
siguieron, valoraron o escucharon en público en 7 días, o 30; sin cifras) y el consejo «Artista - Título».

**Artistas sin foto (cambio `add-artist-portrait-fallback`).** En las filas de Artistas, la respuesta, las filas de otros tipos,
«Prueba con» y `/me/artists` (cuadrícula y lista), un artista sin foto de Commons (o con la foto retirada) muestra la carátula del
disco que lo representa (la misma regla que su página, `resolveArtistPortraitCovers`, en lote) como cuadrado de esquinas
redondeadas a su tamaño de miniatura, nunca ampliada ni recortada en círculo; solo sin ninguna carátula, el ícono, la inicial o el disco.

**Filas (cambio `refine-search-results-phase3`).** Artistas: foto de Commons, país por su nombre, años de actividad o
de vida y, con la discografía explorada, cuántos discos tiene en el catálogo; la mejor coincidencia suma hasta 3 géneros.
Álbumes: media de la comunidad (desde 5 valoraciones) y, con sesión, tu nota, también en "Cargar más". Usuarios:
seguidores de los perfiles públicos y, con sesión, cuántos de los que sigues lo siguen; sin sesión, un solo aviso para
iniciar sesión en lugar de un botón por fila.

**Rediseño «Respuesta primero» (cambios `redesign-search-phase1` a `phase3`, auditoría y mockups en
`mockups/search-2026-11/`).** Fase 1: con una consulta, `/search` usa el marco de 88rem del sitio. El campo de la página es
grande (`ScopedSearchField size="page"`) y es el único buscador visible en escritorio: el campo central del Header se
oculta en `/search` desde `lg` (invisible e inerte, sin mover la fila) y la tecla `/` enfoca el de la página. Debajo van las
pestañas en pastillas, con la cifra en la activa; «Resultados para «x»» queda para lectores de pantalla. Desde `lg` los
resultados ocupan 8 de 12 columnas y una columna lateral fija reúne los filtros (Persona/Grupo, categoría y década, siempre
abiertos) y «Acotar» por artista. Por debajo de `lg`, una sola columna con ese contenido antes de los resultados (Álbumes
tras "Filtros · N"). Los grupos («Otros artistas llamados «x»», «Más resultados», «Otras canciones con este título») llevan
un encabezado de sección (`ResultsGroupHeading`, `h3`). La cifra nunca es menor que lo listado (`displayCount`: con
«radiohed» MusicBrainz informa 0 y la lista trae artistas del catálogo), y la marca de lo ya guardado dice «en el
catálogo», no «en tu catálogo». `/search/advanced` comparte las secciones y no cambia. Fase 2 (la respuesta): en Artistas, `pickArtistAnswer`
elige arriba al homónimo exacto con más discos en el catálogo; si ninguno tiene discos pero hay artistas del catálogo (≥ 2
discos) cuyo nombre contiene todas las palabras, pregunta «¿Cuál «x» buscas?» con los dos de más discos y el primer homónimo
(«Nombre idéntico»); sin datos del catálogo, el primer exacto como antes. Los alias no cuentan (P!nk no entra con «pink»).
Los homónimos se pliegan tras los tres primeros. En Álbumes, si el primero cubre la consulta, una ficha con carátula,
datos, media, las primeras canciones **solo si la tracklist ya está guardada** (`getStoredTracklistPreview`, sin ingerir)
y «También» del mismo artista y título; el resto va en «Otros álbumes». En Canciones, la ficha de la canción resuelta
(duración, tira de discos, «Ver la canción») reemplaza al panel de álbumes. La columna lateral suma «x en otros tipos»
(Artistas → álbumes, Álbumes → canciones, Canciones → álbumes), solo de la base propia, en su propio `Suspense`; en el
teléfono va después de los resultados. La avanzada no cambia. Fase 3: bajo la ficha de Álbumes, si hay ≥ 4 discos y la mitad o más se llama como la
consulta (`albumView`), van en una rejilla «Otros discos llamados «x»» con el artista como titular y el menú «…» sobre la
carátula (también al «Cargar más»); si no, filas «Otros álbumes». La ficha no aparece si la consulta es solo el nombre del
artista del primer disco. En «Otras canciones con ese título», las filas con el mismo título llevan al artista de titular.
Sin resultados ni filtro, `SearchNoResults`: «Nada coincide con «x» en <tipo>», «¿Quisiste decir…?», coincidencias en los
otros tipos **solo de la base propia** (`findInAllOtherTypes`), consejos, búsqueda avanzada y «O empieza por aquí»
(Explorar, `/explore#lanzamientos`, Listas); en la lateral, las búsquedas recientes. Con un filtro activo sigue «Nada con
estos filtros».

**Búsqueda avanzada (cambios `add-advanced-search-phase1` y `redesign-advanced-search`).** Página
propia `/search/advanced`, al estilo de Metal Archives: pestañas **Artistas · Álbumes · Canciones**
(`?type=`), cada una con su formulario `GET` que escribe la URL (solo los campos con valor; los
múltiples, repetidos), así que una búsqueda se puede enlazar. El nombre o título (`q`) es **un campo
más, opcional**: basta con cualquier otro. Sin ningún campo, la página muestra el formulario y no
busca. `/search` sigue siendo el buscador rápido: junto al campo, y en el desplegable del Header, un
enlace "Búsqueda avanzada" abre la pestaña del tipo con el texto cargado. Un enlace a `/search` con
criterios que la búsqueda rápida no tiene redirige a `/search/advanced` con los mismos parámetros.
Todos los campos se aplican igual a la base local (SQL) y a la consulta de MusicBrainz (Lucene, que
acepta consultas solo de campos), así que no reducen la cobertura ni suman requests:

| Pestaña | Campos (parámetro) |
|---|---|
| Artistas | Nombre (`q`) y ¿exacto? (`exact`), tipo (`artistType`), país, uno o varios (`country`), ciudad o región de nacimiento o formación (`area` → `beginarea`), año de inicio desde/hasta (`beginFrom`/`beginTo`) y estado (`ended=0\|1`). |
| Álbumes | Título (`q`, `exact`), artista (`artist`, `artistExact`), año de lanzamiento desde/hasta (`yearFrom`/`yearTo`) y tipo de lanzamiento, uno o varios (`category`). |
| Canciones | Título (`q`, `exact`), artista (`artist`, `artistExact`: fija la interpretación), álbum (`album`, `albumExact` → `release:`), tipo de lanzamiento de sus álbumes (`category`) y duración mínima/máxima (`durMin`/`durMax` en segundos; el formulario muestra `m:ss`). |

Sin la casilla de exacto, el artista y el álbum coinciden por palabras completas y el nombre o título
de forma tolerante; con ella, por igualdad del nombre normalizado (lo que trae la frase de MusicBrainz
se vuelve a filtrar). Una fila sin el dato que pide un campo no coincide (como en MusicBrainz). Un
artista local sin ficha (sin país, ciudad ni fechas) vuelve si la página de MusicBrainz lo trae con el
dato. Artistas pagina ("Cargar más"), porque sin nombre puede haber miles; desde 500 resultados la
página sugiere sumar campos. Cambiar de pestaña conserva solo lo que significa lo mismo en el destino
(artista y tipos entre Álbumes y Canciones; género y premios entre Artistas y Álbumes), nunca `q`.

**Campos del catálogo (cambio `add-catalog-search-fields`).** Un grupo **Del catálogo** suma los campos que MusicBrainz
no indexa: en Artistas, **Activo entre** (del primer al último disco propio, hasta hoy si sigue en actividad; solo
artistas con la discografía explorada), **Género** (con subgéneros) y **Premios** (cualquiera o uno, "Solo
ganadores"); en Álbumes, **Género**, **País del artista** y **Premios**. El año de Época se llama "Año de nacimiento"
con una persona y "Año de formación" con Grupo: nacimiento y actividad no son lo mismo para una persona (mediana de 26
años entre nacer y el primer disco en el catálogo; 1 año entre formación y primer disco para un grupo).

**Tipo de artista (cambio `split-person-search-types`).** Tipo ofrece **Grupo**, **Solista** y **Otras personas**.
Solista se busca como Grupo (base propia y MusicBrainz, `type:person`): buscar a Madonna es lo mismo que buscar a Iron
Maiden. MusicBrainz no indexa cuántos discos tiene alguien, así que Solista solo quita a quien el catálogo sabe sin
discos propios (discografía explorada y ninguno como principal); una persona aún no explorada se conserva, porque puede
ser un solista cargado como integrante de su banda. Otras personas (integrantes, producción, músicos de sesión) es una
búsqueda específica y solo del catálogo: sin rol, personas sin discos propios con alguna pertenencia o crédito de
personal; con **Rol** (Integrante de una banda, Producción o técnica, Músico invitado o de sesión), cualquiera que lo
cumpla, también solistas (Bruce Dickinson es integrante de Iron Maiden). "Activo entre" no aplica a Otras personas. Los
enlaces anteriores con `artistType=person` se leen como Solista, o como Otras personas si traen un rol de personal; el
filtro "Solista" de `/search` usa el mismo valor. Con alguno de esos campos la búsqueda es **solo del catálogo**: no consulta MusicBrainz, pagina de 25 en la
base con la cifra exacta y lo avisa ("Solo artistas/álbumes del catálogo"). Las personas integrantes de una banda
muestran "Integrante de <banda>" en cualquier búsqueda de Artistas. Cobertura en scratch (2026-11-04): género del 75 %
de los álbumes, país del artista del 81 %, 906 artistas con discografía explorada. Quedan fuera: sello, número de
catálogo y formato (solo ~122 álbumes con ediciones; la vía es la búsqueda de *releases* de MusicBrainz), valoración
media (ningún álbum llega a 5 valoraciones), Canciones (necesita apariciones locales) y el mes en el rango de
fechas.

**Recorrido de la búsqueda avanzada (cambio `refine-advanced-search-phase1`).** Con una búsqueda en
curso, los resultados quedan bajo una barra con una pastilla por criterio (un rango es una; cada país y cada tipo de
lanzamiento, una) que enlaza a la búsqueda sin él. Desde `redesign-advanced-search-phase3`, por debajo de `lg` la barra
empieza con «Filtros · N», que abre la hoja de filtros (antes, «Editar búsqueda» desplegaba el formulario en el flujo). El encabezado dice la cifra completa y qué se
cuenta ("53 grupos", "14.514 álbumes"), sin el tope "más de 1000" de `/search`. Sin coincidencias, la
página ofrece quitar cada criterio y, con 2 a 4 criterios, la cifra que daría cada alternativa (llega
por streaming; cada una es una búsqueda más); con nombre, la misma consulta en la búsqueda rápida, que
tolera errores. Una búsqueda amplia (sin nombre, más de 500 resultados) sugiere los campos vacíos que
acotan, y cada sugerencia abre el formulario en ese campo. En Canciones sin título, los resultados son
una lista simple, sin bloque de mejor coincidencia.

**Formulario de la búsqueda avanzada (cambio `refine-advanced-search-phase2`).** Los campos van en
grupos con nombre (Artistas: Identidad · Origen · Época; Álbumes y Canciones: Identidad · Lanzamiento),
todos del mismo alto y alineados, con la coincidencia exacta y la ayuda bajo su control. Un grupo de tres campos usa tres columnas en pantallas anchas; las casillas son oscuras (`.form-check`) y un selector sin elección va atenuado (`polish-search-forms`). La fila de envío cuenta los criterios como la barra ("3 criterios"), sin cifra ni "Limpiar" mientras no haya ninguno, y en móvil queda fija al
pie. Con JavaScript el formulario valida en español antes de navegar (año de 4 dígitos, duración
`m:ss`, "desde" no posterior a "hasta") y marca el campo; sin JavaScript sigue la validación del
navegador y, por URL, un rango invertido se intercambia. Un valor de la URL que no se reconoce
(`category=live`) se avisa sobre la barra en lugar de ignorarse en silencio. Sin campos, la página
ofrece tres ejemplos por pestaña y las últimas 5 búsquedas avanzadas mostradas en ese navegador
(`localStorage`, como las recientes de `/search`).

**Resultados de la búsqueda avanzada (cambio `refine-advanced-search-phase3`).** Las filas destacan
los datos que la búsqueda filtró (tipo, país, ciudad y años del artista; artista, tipo y año del
lanzamiento; álbum y duración de la canción), para comprobar de un vistazo que cumplen lo pedido. En
todas las búsquedas, las filas de artista suman la ciudad o región de inicio y los años también para
los artistas que solo vienen de MusicBrainz (con lo que trae la propia búsqueda), la desambiguación
deja de repetir el país, y las canciones muestran su duración. En pantallas anchas hay vista
**Tabla** al estilo de Metal Archives (una columna por dato, las de los criterios marcadas, sin orden
por columna porque MusicBrainz no ordena); Lista es la vista por defecto, la elección se recuerda en
el navegador y "Cargar más" la respeta. En el teléfono siempre se ve la lista.

**Rediseño de la búsqueda avanzada (cambios `redesign-advanced-search-phase1` a `phase3`, auditoría y mockups en
`mockups/advanced-search-2026-11/`, dirección «C · Facetas» con las pastillas de «A · Ficha»).** Fase 1: marco de 88rem
con el contenido a su ancho de lectura, título de página grande y pestañas en pastillas como en `/search`. Tipo de artista y
Estado pasan de desplegable a pastillas de radio (Cualquiera = valor vacío, que se omite o el servidor ignora) y Tipo de lanzamiento a casillas
en pastilla: siguen siendo campos del formulario GET, con los mismos parámetros. El grupo «Del catálogo» lleva la etiqueta
«solo lo ya cargado» y su ayuda en texto legible; ningún texto del formulario baja de 12 px. Fase 2: desde `lg`, los
filtros van en una columna izquierda fija bajo la cabecera (4/12; 3/12 desde `xl`) y a la derecha, el campo principal
(nombre o título, su coincidencia exacta y Buscar), los criterios aplicados con «Quitar todo» y los resultados, o sin
criterios una introducción con los ejemplos y las recientes. Es un solo formulario GET: el campo principal está fuera del
`<form>` y se asocia con el atributo `form`, así que sin JavaScript se envía igual. Los grupos (Tipo de artista, Origen,
Época, Del catálogo; Artista, Lanzamiento; Artista y álbum) son secciones `<details>` con la cifra de sus criterios: se
abren las que tienen un valor de la URL o, sin búsqueda, las dos primeras; un error de validación o una sugerencia de la
búsqueda amplia abre la sección de su campo. El pie de la columna cuenta los criterios y ofrece «Quitar todo» y «Aplicar».
Desde `lg` los filtros ya no se recogen. Fase 3: por debajo de `lg`, «Filtros · N» (N = criterios de la URL sin el campo
principal) abre los filtros en una hoja modal desde abajo, de hasta el 85 % del alto. La hoja es el mismo panel, sin
portal, así el formulario sigue en el DOM. Tiene título y cerrar, sus secciones se desplazan por dentro y el pie con «Aplicar»
queda al final. Atrapa el foco, se cierra con Escape, con el fondo o con cerrar, deja quieta la página y devuelve el foco
a «Filtros»; al pasar a `lg` se cierra. Sin JavaScript, «Filtros» es un ancla a `#advanced-search-filters` y CSS abre la
hoja con `:target`. Bajo los rangos de año de nacimiento o formación (Artistas) y de lanzamiento (Álbumes) hay atajos de
década (60s a 2020s) que llenan desde y hasta, se marcan si el rango coincide y, pulsados de nuevo, lo vacían; solo
aparecen con JavaScript. Con esta fase el rediseño queda completo.

**Tiempos de respuesta (cambio `speed-up-search`).** En `/search` y `/search/advanced`, los tres
tipos pintan primero las coincidencias locales y transmiten lo de MusicBrainz cuando llega; en
Artistas, la redirección por coincidencia exacta única la decide esa parte transmitida (la lista
local puede verse un instante antes del salto). Canciones lee las apariciones de las ediciones que
ya trae la búsqueda de recordings, sin browse aparte. Mientras se resuelve un envío, el botón del
formulario avanzado y el del Header quedan deshabilitados y los resultados anteriores se atenúan;
el desplegable conserva las sugerencias anteriores (atenuadas) hasta que llegan las nuevas.

**Tolerancia a errores de tipeo — limitación conocida (aceptada por ahora).** La base
local coincide por *substring exacto*, sin distinguir mayúsculas (`ILIKE '%texto%'`): no
tolera puntuación, apóstrofes ni palabras cambiadas — `Guns and Roses` no encuentra
`Guns N' Roses` en local, ni `LA Guns` a `L.A. Guns`. Toda la tolerancia a errores viene
de la búsqueda en vivo de MusicBrainz (índice full-text), que está limitada a 1 req/seg,
cuyo ranking varía entre llamadas y se cachea 10 minutos por texto exacto (los fallos no se
cachean). Consecuencias observables:

- Una misma búsqueda mal escrita puede no devolver nada una vez y funcionar al reintentar,
  según haya respondido MusicBrainz esa vez.
- Un artista con discografía ya cacheada localmente **no** muestra la marca "en tu catálogo"
  ni sube en el orden si se llega a él por un nombre mal escrito: entra vía MusicBrainz, en
  el grupo "solo-MB".
- Con MusicBrainz caído, el catálogo propio no es buscable por variantes del nombre.

Se acepta a propósito en esta etapa: con catálogo chico el matching difuso local casi no
dispararía (el artista todavía no está en la base) y el umbral de similitud se calibraría a
ciegas, sin datos de uso. El camino cuando se decida abordarlo —columna normalizada
(`unaccent` + minúsculas + sin puntuación) + índice `pg_trgm`, con el score de similitud
como desempate **dentro** del orden determinista actual, en su propio cambio de OpenSpec—
se revisa antes de una exposición pública o cuando el catálogo tenga volumen real.

## 2. Perfil de artista

**Portada (cambio `modernize-artist-page-phase1`, 2026-11 — propuesta «D · Mezcla» de la auditoría del 2026-11-21, mockups en
`mockups/artist-2026-11/`).** La cabecera es una franja a todo el ancho cuyo fondo sale **siempre** de las carátulas de la
discografía principal (miniaturas de 250 px): con 8 o más, un muro atenuado; con 1 a 7, el color desenfocado del último trabajo y hasta
5 fundas en abanico (con una sola, el disco asoma; en el teléfono el abanico sube junto al retrato); sin carátulas, un disco
dibujado. La foto de Commons es un **retrato circular** con su crédito en la esquina de la portada; sin foto, la carátula del disco
mejor valorado (o del más antiguo con año) en cuadrado y enlazada al disco; si Principal no tiene ninguna carátula, la misma regla sobre la
primera sección con carátula entre Sencillos, En vivo, Recopilatorios y Otros (nunca Apariciones: ahí es invitado; `add-artist-portrait-fallback`);
sin carátulas en ninguna, las iniciales. Nombre grande, descripción
debajo y la ficha en dos líneas: géneros, tipo (ya no es antetítulo), los datos de abajo, alineación, premios y la **comunidad**
en una línea («312 oyentes · 120 seguidores (34 lo tienen de favorito) · 12 listas», cada cifra en 0 omitida); luego enlaces y
En vivo. Sin sesión, la acción principal es «Seguir a {artista}» (al inicio de sesión) con una frase, en lugar del panel; con
sesión, el panel «Tu relación» ocupa la columna derecha de la portada. El resumen de Wikipedia salió de la cabecera: lo muestra
la pestaña Biografía. La página usa el contenedor de 88rem. Fases siguientes: **2** — «La banda a lo largo del tiempo» sobre la
alineación estilo Metal Archives y la Biografía con ficha lateral; **3** — barra de la discografía en dos filas (mismo orden,
agrupación y vista por defecto), carátulas sin choque con la etiqueta de tipo ni icono de imagen rota, escala de títulos.

**Línea de tiempo de la alineación (cambio `modernize-artist-page-phase2`, 2026-11).** La pestaña Integrantes de un grupo
muestra, encima del filtro de sub-vistas (en Completa, Actual y Antiguos; no en Apoyo), «La banda a lo largo del tiempo»: una fila
por integrante actual y antiguo con un tramo por período de cada rol (voz en ámbar, instrumentos en papel atenuado) sobre un eje de
la formación a hoy o a la separación. No inventa fechas: sin año de inicio el tramo arranca en la formación con el inicio
desvanecido, terminado sin año de fin dura un año con el fin desvanecido, y un período sin años no se dibuja; con menos de dos
integrantes fechados no aparece. Cada fila lleva para lectores de pantalla el mismo texto de roles y años que la lista estilo Metal
Archives, que no cambia. La Biografía ya tenía su ficha lateral (`refine-artist-page-phase3`), así que esta fase no la toca.

**Discografía (cambio `modernize-artist-page-phase3`, 2026-11; cierra la propuesta D en tres fases).** La barra fija de la
discografía tiene dos filas: arriba las secciones (en el teléfono, una línea que se desplaza de lado); debajo el buscador y los
grupos Filtrar (con sesión y marcas), Agrupar (grilla) y Vista, con su rótulo corto visible desde la tableta. Desde 640 px, los grupos que no
caben junto al buscador bajan de línea en vez de salirse de la página. El orden, la
agrupación y la vista por defecto no cambian. En la grilla, el relleno de un disco sin carátula baja su título cuando la tarjeta
lleva «★ Mejor valorado» o «EP», y una carátula que falla —también antes de que la página se hidrate— cae a ese relleno (en la tabla,
al disco dibujado) en lugar del icono de imagen rota. Los títulos de bloque y de grupo de la tabla usan la escala de «Comentarios».

**Ajustes de la portada (cambio `refine-artist-stage`, 2026-11).** Con sesión, el panel «Tu relación» ya no va en la columna
derecha de la portada (la estiraba y tapaba el abanico): es una franja a todo el ancho bajo la portada, con los tres conmutadores a
un lado y las demás filas en columnas. Si el retrato es una carátula (artista sin foto), esa carátula no se repite en el abanico.
La ficha va en tres líneas como mucho —datos; alineación, premios y comunidad; enlaces—, la alineación nombra hasta 3 personas o
bandas y cuántas más, «Primer disco» y «Fallecimiento» llevan su rótulo a la vista y los enlaces externos van atenuados, sin
subrayado permanente. Si a Principal le faltan carátulas para llenar la portada, el servidor resuelve hasta 12 de sus discos más
recientes al cargar (`src/services/catalog/stage-covers.ts`, 1,5 s como mucho; el resto termina después de responder; solo Cover
Art Archive).

**Cabecera simplificada (cambio `simplify-artist-header`, 2026-12-14; mockups en `mockups/artist-header-2026-12/`,
opción B).** Manda sobre lo anterior en lo que difiera: tipo, origen y periodo van en una línea sobre el nombre
(«Banda · Los Ángeles, Estados Unidos · 1981 – hoy»); debajo, nombre, descripción y géneros. A la derecha (debajo en
pantallas angostas): «Seguir a {artista}» sin sesión, las cifras de la comunidad y los enlaces como iconos, con
«Conciertos en setlist.fm» en texto. La portada ya no lista integrantes, bandas ni premios: tienen su pestaña. «VS» y
Compartir son botones de icono (también en disco y canción). Con sesión, el botón «⋯» reúne «Corregir datos» (quien
cura), la sugerencia o restauración de foto y «Reportar un dato»; la nota pública de datos corregidos va al pie.

Lo que sigue describe la estructura original; donde contradiga los párrafos anteriores, mandan ellos.

**Estructura** (cambio `redesign-artist-page`, 2026-09 — la página es un híbrido entre ficha
de biblioteca y biografía, con la misma estructura que el álbum):

- **Cabecera**: foto rectangular 4:3 (a lo sumo 200 px; 96 px en móvil, junto al nombre) con
  el crédito que exige su licencia (autor y licencia enlazados, ADR 0021) o el placeholder;
  antetítulo de tipo ("Banda", "Solista"), nombre y la descripción corta de Wikidata en el
  idioma de la interfaz; **ficha** (grupo: Origen y Actividad con estado "Activa" /
  "Separada"; persona: Nacimiento con fecha y lugar, Fallecimiento y **Primer disco** con el año de su
  primer disco principal; **Integrantes** —o **Última alineación** si la banda se separó— con hasta 5
  nombres y "Ver alineación", o **Bandas** en una persona con "Ver todas"; Enlaces en orden
  fijo: sitio oficial, Bandcamp, Wikipedia y una plataforma de streaming; **En vivo** en grupos y personas, con
  "Conciertos en setlist.fm" —la página que declara MusicBrainz o, si falta, la búsqueda por nombre—); y un **resumen** de Wikipedia de tres líneas con "Seguir leyendo" y la
  atribución CC BY-SA 4.0. Sin géneros por ahora (los de MusicBrainz son etiquetas no
  comerciales) y sin la desambiguación de MusicBrainz ni el nombre legal. Cada dato que falta
  se omite sin dejar huecos. Los enlaces externos van en texto claro con subrayado punteado y
  `↗`, y el crédito de la foto en letra chica y tenue (`polish-artist-header`).
- **Panel "Tu relación"** (columna lateral en escritorio): Siguiendo, Favorito y Pendiente
  como conmutadores; Escuchas y Colección calculadas desde los discos de la discografía propia
  (nunca el total de la discografía, que la regla de recorridos prohíbe fuera de su gestión);
  Listas con el mismo selector de casillas que el álbum; y Recorrido (barra sin cifras y
  enlace a la gestión, o "Armar recorrido"). **Sin estrellas ni reseña del artista.** Sus
  acciones de texto van en gris: el ámbar queda para los conmutadores activos. En escritorio
  el panel se estira hasta el final de la cabecera.
- **Bloque de comunidad**: Oyentes (personas con escuchas del artista o de sus discos),
  Seguidores (con "N lo tienen de favorito", también "<5") y En listas, con el umbral de 5 del
  álbum; cada celda pone la cifra primero y la etiqueta debajo, en una fila de tres también en
  móvil (cambio `refine-artist-page-phase1`). Sin promedio de estrellas ni agregado de recorridos.
- **Pestañas** enlazables: **Discografía** (por defecto), **Integrantes** (grupos) o **Bandas**
  (personas), solo si hay algo que listar, y **Biografía** (la introducción completa del artículo
  de Wikipedia; solo si existe). En Biografía la cabecera no repite el resumen.
- **Discografía por secciones** (`?section=`): Principal (estudio, EP y bandas sonoras
  propias), En vivo, Recopilatorios, Sencillos, Otros y Apariciones, cada una con su cantidad;
  grilla por defecto en Principal y tabla en el resto, con la elección recordada por sección
  en el navegador; "Mostrar más" de a 48 en la grilla; "Mejor valorado" (mayor media con al
  menos 5 valoraciones) y las marcas del usuario (su nota o ✓ si solo escuchó, favorito y
   Pendiente). La tabla muestra la **Media** ("—" con menos de 5 valoraciones) y la etiqueta de
   tipo junto al título solo cuando no es álbum. Desde `refine-artist-page-phase1` la columna
   **Media** solo aparece si algún disco de la tabla llega al umbral y **Tú** solo con sesión; cambiar
   de sección no va al servidor (todas las secciones ya están en el cliente): actualiza la URL con
   `history.pushState`, "atrás" vuelve a la sección anterior y un clic con modificador abre la
   sección en otra pestaña. En móvil las secciones van en una sola línea con desplazamiento.
- **Principal ordenada** (cambio `refine-artist-page-phase2`): con álbumes y EP, Principal se parte en dos bloques con
  título y cantidad, **Álbumes** y debajo **EP** (carátulas más chicas y sin etiqueta "EP"); en tabla, un grupo por
  bloque. En la grilla, un disco sin carátula muestra su título y año en el cuadro en lugar del vinilo, y un bloque de 12
  discos o más se separa por décadas ("Años 80", "Años 2000"; "Sin año" al final). Las pestañas y la barra de la
  discografía quedan fijas al bajar (en móvil la barra va en una fila) y, con la barra pegada, cambiar de sección lleva
  la sección nueva justo debajo.
- **Tu relación con la discografía** (cambio `refine-artist-page-phase3`): con sesión y alguna marca propia, la barra
  ofrece **Todo · Sin valorar N · Tuyos N**; el filtro atenúa (no esconde) los demás discos en grilla y tabla, y
  `?filter=unrated` lo abre activo. El panel "Tu relación" suma la fila **Valoraciones** ("5 discos · media 4,3", nunca
  contra el total de la discografía) con "Ver sin valorar →", que activa ese filtro.
- **Sección Comunidad** (cambios `move-artist-tier-to-community` y `redesign-artist-community-board`, spec
  `artist-community-section`): en todas las pestañas, entre el contenido de la pestaña y los comentarios. En escritorio son
  dos columnas: el tier de la comunidad y, a su derecha, tu tier list, las de otras personas y los duelos y torneos. En
  pantallas angostas va todo en una columna, en ese orden. Está en un `Suspense` del layout (usa la discografía que la
  portada ya carga). Un artista sin discos muestra solo los duelos y torneos y, si tampoco tiene, no muestra la sección.
  - **Por qué no es una vista de la discografía:** como tercera vista junto a Grilla y Tabla quedaba escondida, y al
    recordarse en el navegador dejaba a la persona frente a «sin votos suficientes» en el próximo artista. Un `tier`
    guardado se trata como valor desconocido.
- **Tier de la comunidad** (spec `artist-community-tier`): los discos de Principal (o de la primera sección con discos).
  - **Reparto en niveles:** cada disco va al tramo S–F que contiene su nota de la comunidad 1–100 (`communityTierIndex`,
    ADR 0089), la misma de la insignia del álbum, que se ve sobre su carátula. Así la letra y la nota no se contradicen.
  - **Orden y aspecto:** dentro de cada nivel, por nota y luego por año. Un nivel vacío intermedio es una franja angosta;
    los que quedan por debajo del último con discos se juntan en una línea («C D E F sin discos»).
  - **Discos con menos de 5 valoraciones:** a la vista debajo (`UnrankedDiscs`), con «2 de 5», los más cercanos al umbral
    primero; hasta 12 y el resto en un desplegable. Cada uno lleva su menú «…» (`AlbumQuickActions`) para valorarlo sin
    salir. Al cerrarse el menú tras cambiar la valoración (`onRatingSettled`) se refresca la página: el conteo, la nota y
    el nivel los decide el servidor. Si ninguno llega, el encabezado explica que el tier se arma con los votos.
  - **Se calcula en cada carga:** no se guarda nada.
- **Tier lists de la gente** (spec `artist-tier-lists`): en la misma sección, en la columna derecha.
  - **La tuya** (`ArtistOwnTier`, ancla `#tier-lists`): sin sesión, invita a armarla y va al registro con la intención
    `tier`, que vuelve a este bloque (ADR 0079). Con sesión y sin ninguna, la crea en un toque desde la discografía
    (`TierFromDiscographyButton`). Con una, dice quién la ve y muestra sus tres primeros niveles; si todo sigue en la
    bandeja, ofrece «Ubicar los discos».
  - **Las de otras personas** (`ArtistTierListsShelf`): las 3 actualizadas más recientemente, sin la tuya, y «Ver todas»
    si hay más. Sin ninguna, el bloque no aparece. La página completa está en `/artist/[id]/tier-lists`, de a 24 con
    `?page=`, e incluye la tuya.
  - **Qué cuenta como tier list del artista:** todos sus ítems ubicados tienen al artista como crédito principal (la
    bandeja no cuenta). Se deriva de los ítems en cada consulta, partiendo del artista (créditos → ítems → tier lists candidatas): el costo
    crece con las tier lists del artista, no con las del sitio. Medido con 10 000 tier lists: ~17 ms para un artista con 100 y ~400 ms para
    uno con más de 3 000; si eso pasa a ser común, materializar la pertenencia.
  - **Visibilidad:** la misma que el descubrimiento de listas (`publicListBaseConditions` con `kind = 'tier'`).
- **Duelos y torneos del artista** (spec `entity-tournaments-section`): el último bloque de la columna derecha. En disco y
  canción siguen siendo una sección propia.
- **Premios** (mismo cambio): pestaña `/artist/[id]/awards` cuando el artista tiene alguna nominación como intérprete
  (a él, a un disco o a una grabación con crédito principal; las categorías de compositores no cuentan), con una tarjeta
  por ceremonia de la más reciente a la más antigua, lo ganado primero, y "Incorporado" en los salones de la fama; la
  ficha de la cabecera suma "Premios: N ganados · N nominaciones · Ver →".
- **Biografía**: junto al texto, una tarjeta con primer y último álbum, cuántos álbumes y la alineación (integrantes
  actuales y antiguos, o bandas de una persona), con las mismas lecturas de la cabecera. En la columna "Tú", el tooltip y el texto
   accesible de la nota propia incluyen el puntaje detallado (`Tu nota: 4,5 · 86/100`) cuando
   existe (cambio `add-my-ratings-library`); lo visible sigue siendo `★ 4,5`.
- **Menú "…" por disco** (cambio `add-discography-quick-actions`): en la esquina de la carátula
  (al pasar el mouse o con el foco; siempre visible en táctiles) y en la última columna de la
  tabla. Registrar escucha en un clic (con "Agregar detalles"), Favorito, Pendiente, agregar a
  listas, calificar con estrellas e ir al álbum, sin salir de la discografía; cada acción se
  comporta como en el panel del álbum y actualiza las marcas. Es un diálogo no modal (hoja
  inferior en móvil), uno abierto a la vez; sin sesión invita a iniciar sesión.
  Desde `extend-album-quick-actions`, el mismo menú está en los resultados de búsqueda de
  álbumes, las tarjetas de Explorar, las listas de álbumes ajenas y la tira de la discografía del
  álbum (salvo el disco actual); ahí las marcas se piden al abrirlo
  (`GET /api/me/release-groups/[id]/marks`).
- **Orden de la tabla**: Año, Título, Media y Tú ordenan la tabla (el primer uso en su sentido
  natural: año ascendente, título de la A a la Z, notas descendente; el segundo lo invierte); los
  discos sin valor van al final y cambiar de sección vuelve al orden por año. El título se compara
  con `Intl.Collator` del idioma de la interfaz (`numeric`: "Vol. 2" antes que "Vol. 10"), sin
  quitar artículos ("The Wall" va en la T), y los títulos repetidos se desempatan por año.
- **Buscador de la discografía** (cambio `add-discography-search`): con 20 discos o más, un campo en
  la barra de secciones (en móvil, una lupa que lo despliega) filtra en el cliente todas las
  secciones ya cargadas, sin request. Con texto, la sección se reemplaza por una tabla de resultados
  agrupada por sección (mismas columnas, marcas y menú "…"), las pastillas muestran las
  coincidencias de cada sección y llevan a su grupo, y el selector de vista se oculta. Coincide sin
  distinguir mayúsculas, acentos, ligaduras ni apóstrofos ("dont" encuentra "Don’t"), en Apariciones
  también por el artista principal y, con un año de cuatro cifras, por año. Esc o el botón de borrar
  restauran la sección; la búsqueda no va a la URL. Sin coincidencias, enlaza a
  `/search?type=album&q=`; si `discography_complete_at` es `NULL` (primera visita de un artista con
  más de 300 discos), avisa que puede faltar algún disco.
- **Integrantes** (cambio `add-artist-members-tab`, al estilo de Metal-Archives): sub-vistas
  Completa (por defecto), Actual (o Última alineación), Antiguos y Apoyo en `?view=`, ocultas
  si están vacías. Cada fila: nombre enlazado, ★ fundador, (†año) si murió, y una línea por
  grupo de instrumentos con sus períodos en años ("Batería (1981–1999, 2004–presente)"),
  "adicional" y "período desconocido". Debajo, **"También en"**: las otras bandas del
  integrante (actuales, "ex-" y "(apoyo)"), enlazadas, en **una sola línea** con 3 y "+N" que
  expande solo esa fila. Los **músicos de apoyo** van en su propio bloque (MusicBrainz no
  distingue gira de estudio). Mientras se sincronizan los integrantes en segundo plano (10 por
  visita) se avisa que sus otras bandas aparecerán en la próxima visita.
- **Bandas** (una persona): tarjetas de sus grupos con foto (sin ella, la carátula que lo representa, `add-artist-portrait-fallback`), instrumentos y períodos, años del
  grupo y discos principales; "Apoyo para" (artistas a los que acompañó); y sus propios
  músicos de apoyo si es solista.
- Al pie, fuera de las pestañas: **Comentarios** de la comunidad, con **tema** (cambio
  `add-artist-comment-topics`): Para empezar (para quien llega al artista), Álbumes, Canciones y General
  (por defecto). Chips Todos + un chip por tema filtran la misma lista en el servidor; al escribir, el
  selector de tema arranca en General o en el chip activo; el tema no se edita. Reemplaza a "Notas de la
  comunidad" (que era un comentario con otro título): las notas anteriores quedaron en General. Álbum y
  Canción mantienen su caja de comentarios sin temas.

**Caso Roger Waters / Pink Floyd (referencia del proyecto):** la discografía de una persona
muestra **solo sus propios discos** (y sus apariciones); sus bandas aparecen en la pestaña
**Bandas** (antes, en la franja "También en" de la discografía), con sus instrumentos y períodos
y la cantidad de discos principales de cada banda (si su discografía ya se sincronizó),
enlazadas a sus páginas. Antes de este cambio se
mezclaban los discos de las bandas con los del solista. Los recorridos siguen usando la
discografía combinada.

**Artista sin discografía todavía cacheada:** la búsqueda ya no ingiere nada — abre un
artista recién descubierto (stub creado por la búsqueda o por créditos de `feat.`)
dispara `findOrIngestDiscography` en el request que resuelve esta pantalla, con el estado
de carga propio del perfil. Desde la página de resultados, el aviso de "primera
importación" corresponde acá, no a la búsqueda.

**Carátulas:** carga progresiva (lazy) — la grilla de álbumes se renderiza de inmediato
sin carátula, y cada álbum completa la suya en segundo plano apenas es visible. Decisión
ya tomada (Opción C, `00-backend-analysis.md`); nunca bloquear el render inicial de la
página esperando carátulas. Desde `redesign-artist-page`, una carátula sin resolver se pide
recién cuando su tarjeta o fila entra en pantalla (o está a 200 px): 200 discos sin resolver no
disparan 200 requests al abrir la página.

## 3. Detalle de álbum

**Portada (cambio `modernize-album-page-phase1`, 2026-11 — propuesta «A · Portada» de la auditoría del 2026-11-24, mockups en
`mockups/album-2026-11/`).** La cabecera es una franja a todo el ancho con la propia carátula desenfocada de fondo (solo color) o,
sin carátula, el disco dibujado: las mismas capas que la portada del artista (`src/components/catalog/stage-layers.tsx`). La
carátula sale de su funda con un vinilo asomando detrás, sin pasar de 250 px. Arriba del título, una línea con el tipo de obra y el
año; el título va grande y los artistas debajo; la ficha es una línea (géneros, fecha, pistas y duración, sello, producción —los
productores de los créditos— y la edición con «N ediciones →»). La franja de comunidad omite las celdas en 0 y no aparece si no hay
nada que contar. Sin sesión, la acción principal es «Valorar este disco» (al inicio de sesión) en lugar del panel; con sesión, el
panel «Tu relación» ocupa la columna derecha. En el teléfono la funda va primero. Contenedor de 88rem. Fases siguientes: **2** —
compositores bajo cada canción y columna «En este disco» (formación, producción, ediciones por formato); **3** — una sola invitación a
opinar (Reseñas y Comentarios siguen separados), franja de discografía y estados vacíos.

**Canciones (cambio `modernize-album-page-phase2`, 2026-11).** Cada pista muestra bajo el título sus compositores (la autoría de
la obra que ya lee Créditos), enlazados; sin autoría no hay línea. Junto a la lista (debajo en pantallas angostas) va la columna «En
este disco»: la formación (integrantes del artista principal con sus instrumentos, con las traducciones de Créditos), la producción
(productores primero, hasta 4, con «Todos los créditos →») y las ediciones contadas por familia de formato con el mismo alcance que el
filtro de Ediciones (solo con más de una edición, «Ver las N ediciones →»). Cada bloque se omite sin datos; sin ninguno, la lista
ocupa el ancho completo. Las familias de formato viven en `src/components/album/edition-formats.ts`.

**Conversación (cambio `modernize-album-page-phase3`, 2026-11; cierra la propuesta A en tres fases).** Una sola invitación por lugar:
sin reseñas, la pestaña Reseñas muestra un único bloque «Todavía nadie reseñó este disco» con la acción (sin sesión, «Inicia sesión
para reseñar»; con sesión, «Escribir reseña», que abre el formulario) en lugar de la caja vacía más la fila de invitación; sin sesión y
sin comentarios, Comentarios dice en una frase «Todavía no hay comentarios. Inicia sesión para comentar» (la sección es compartida, así
que también en artista y canción). La pestaña se rotula «Reseñas» sin «0» y el título de la franja de discografía usa la escala de
Comentarios. Reseñas y Comentarios siguen separados.

Lo que sigue describe la estructura anterior; donde contradiga el párrafo anterior, manda la portada.

**Estructura** (cambio `redesign-album-page`, 2026-09 — la página se lee como ficha de
biblioteca, con Metal-Archives como referencia y la capa personal de Letterboxd):

- **Cabecera**, renderizada una vez por un layout común de pestañas: carátula (miniatura de
  250 px como máximo, por licencia), **tipo de obra como antetítulo** (siempre, también
  "Álbum de estudio"), título, **todos los artistas principales** con su `joinPhrase`,
  **ficha técnica** (lanzamiento con la precisión conocida, duración total —con "≥" si falta
  alguna duración—, edición mostrada y, cuando el catálogo lo conozca, sello; solo se pintan
  filas con dato), **bloque de comunidad** (media de estrellas y detallada, valoraciones y
  reseñas, "lo coleccionan / lo buscan" en tres tarjetas —los conteos bajo umbral se ven
  como "<5"—, un enlace "Aparece en N listas" solo si N > 0, e histograma; umbrales en
  `01-domain/business-rules.md`) y el **panel "Tu relación"** (valoración propia, reseña,
  escuchas, favorito, Pendiente, colección y listas, mostrados como estado).
- **Panel "Tu relación"** (cambio `rework-album-relation-panel`, 2026-09): todas las filas
  siempre visibles, sin menú "···" ni "Más acciones", también en móvil. **Nota**: cinco
  estrellas en línea con medias estrellas que guardan con un clic; junto a ellas, un botón
  abre un diálogo con el puntaje detallado limitado al tramo de las estrellas, destacar y
  borrar. Cambiar las estrellas descarta el puntaje detallado (cada valor de estrellas tiene
  su propio tramo, ver `business-rules.md`) y lo avisa. **Escuchas**: conteo y última
  fecha, "+ Registrar" y una confirmación con "Agregar detalles". **Favorito** y
  **Pendiente**: conmutadores con ícono (corazón y marcador). **Listas**: "En N de tus
  listas" (listas y Caminos propios, sin recorridos de artista) y un selector de casillas
  con búsqueda que agrega y quita; las listas de la comunidad que contienen el álbum se
  abren desde el bloque de comunidad, no desde el panel.
- **Pestañas con URL propia** (slugs en inglés): `/album/{id}` (Canciones, siempre la
  pestaña por defecto), `/album/{id}/reviews` (Reseñas, con contador), y `/credits` y
  `/editions`, que se muestran solo cuando el cambio de datos
  `enrich-album-editions-and-credits` las alimente.
- **Pestaña Créditos** (cambio `compact-album-credits`, 2026-09): el primer nivel se rotula
  "Artista principal" cuando todos los artistas principales son personas e "Integrantes de
  la banda" en los demás casos, y está siempre visible. Músicos invitados y Producción y
  sonido (y Composición) se muestran siempre contraídos, con la cantidad y los tres
  primeros nombres; solo el primer nivel queda a la vista. Arte y otros sigue contraído. Cada fila muestra 4 roles y
  "+N" para el resto, con las pistas en línea propia. Los modificadores de MusicBrainz no
  se muestran como roles: `additional`/`guest` se omiten en instrumentos y voces, `solo` es
  un matiz, y los demás forman etiquetas compuestas ("coproducción"); `membranophone` se
  lee "percusión".
- **Créditos por canción** (cambio `album-credits-by-song`, 2026-09): un control **Por
  persona / Por canción** con el estado en la URL (`?view=songs`, enlazable y renderizado en
  el servidor). La vista por canción lista cada pista con Producción, Intérpretes, Sonido y
  Otros, más los créditos de edición una vez como "Todo el álbum"; una pista sin créditos lo
  indica. En la vista por persona, quien no es integrante y tiene un crédito `producer` va a
  Producción y sonido aunque también toque (producir pesa más que tocar: en pop el
  productor suele tocar todo), con la producción primero en sus roles; programar o mezclar
  no promueve. Los números de pista enlazan a la canción con su título; "+N" aparece solo con
  2 o más roles ocultos; una solista va en línea compacta (el bloque destacado queda para
  bandas); el título "Créditos" es solo para lectores de pantalla; un instrumento sin
  especificar se lee "varios instrumentos".
- **Composición** (cambio `add-songwriter-credits`, 2026-09): compositores y letristas vienen
  de las **obras** de MusicBrainz (la autoría cuelga de la obra, que comparten estudio, vivo
  y covers) y llegan en la **misma** request de edición (`work-rels+work-level-rels`), sin
  requests extra. La vista por persona muestra una sección **Composición** tras el primer
  nivel (eje aparte: una autora puede figurar además en Producción), con la misma regla de
  contracción; la vista por canción pone el grupo **Composición** primero. Roles: `writer` →
  "composición", `composer` → "música", `lyricist` → "letra". Obras sin autores cargados en
  MusicBrainz no muestran nada; las editoriales no se guardan. Los álbumes ingeridos antes se
  completan al visitarlos o con `scripts/backfill-personnel-credits.ts` (marca
  `release.works_synced_at`).
- **Pulido de Créditos** (cambio `polish-album-credits`, 2026-09):
  - Los roles de intérprete se ordenan por peso: voz principal, instrumentos, coros y otras
    voces, y al final la percusión menor (pandereta, shakers, palmas…). Los demás roles
    no se mueven, y el "+N" esconde lo de menor peso.
  - Las pistas se compactan: 3 o más seguidas del mismo disco forman un rango ("pistas
    2–6, 9", con los extremos enlazados). Si alguien está en todas las pistas menos una o
    dos, y la edición tiene al menos 5, se lee "todas salvo la pista 1", con la excluida
    enlazada.
  - Los niveles contraídos (Composición, Músicos invitados, Producción y sonido, Arte y
    otros) forman una sola lista con divisores, chevron y fondo al pasar el mouse.
  - La pestaña tiene un ancho de lectura acotado (`max-w-3xl`), para que los roles no queden
    lejos del nombre en pantallas anchas.
  - Cada fila muestra roles y pistas en una sola línea ("batería, coros, percusión · todas las pistas"),
    con las pistas en tono secundario, y la columna del nombre mide 11rem.
- **Contexto sin desplegar** (cambio `album-credits-context`, 2026-09):
  - La autoría de los integrantes no se repite en sus filas (se probó y se retiró: ocupaba
    demasiado en un bloque de roles); queda en la sección Composición.
  - Con una banda, el resumen de Composición cuenta a los integrantes aparte y nombra a los
    autores externos ("5 · 4 integrantes + Donna McDaniel"; "3 · todas integrantes"). Con
    una solista se usa el resumen general. Al desplegar se lista a todos los autores.
  - Un nivel contraído de hasta 3 personas nombra a cada una con su primer rol ("Bob Rock
    (producción) · Chris Taylor (ingeniería)") y sigue contraído.
  - "Créditos según MusicBrainz" enlaza a la página de la edición representativa en
    musicbrainz.org, en una pestaña nueva (`AlbumPersonnel.releaseMbid`).
  - Se tradujeron los roles e instrumentos que llegaban en inglés ("other vocals", "grand
    piano", "video director"…). Una prueba exige las mismas claves en `es` y `en`.
- **Al pie**, fuera de las pestañas: franja de discografía del artista principal (mismo
  tipo de obra, orden cronológico, anterior / siguiente) y **comentarios**.
- **Móvil**: carátula e identidad, línea resumen de comunidad, panel (mismas filas que en
  escritorio), ficha técnica colapsable, pestañas.

**Pestaña Canciones:** tracklist de la edición representativa con posición, título completo
(sin truncar), duración y subtotal por disco. Cada pista muestra su variante (en vivo,
remix, regrabación, con enlace a la original), el artista cuando no es el del álbum
(recopilaciones) y la marca de **favorita de la comunidad** junto al título (hasta 3 pistas
con al menos 5 reacciones `loved`/`obsessed` públicas; no hay media de estrellas de la
comunidad por pista), explicada con una leyenda sobre la lista. Desde
`rework-album-tracklist` (2026-09), con sesión cada fila muestra siempre tu relación con la
canción: tu nota en estrellas chicas, la marca de escuchada y un corazón de favorito que se
alterna sin abrir el menú. La pestaña no repite lo que ya muestran la barra de pestañas y
la ficha técnica: el título "Canciones" es solo para lectores de pantalla, la línea de
edición mostrada solo aparece en móvil y el total al pie solo con varios discos. Las marcas
son íconos de tamaño fijo (todas las filas miden lo mismo) y la fila se resalta al pasar el
cursor. El menú "···" ordena las acciones según el Modelo C: registrar escucha y reaccionar
primero; después valorar, favorito y listas ("Ir a la canción" se quitó: el título ya
enlaza). Valorar abre estrellas en línea que guardan con un clic, con "Quitar nota" y el
mismo aviso que el panel si se descarta un puntaje detallado; registrar escucha muestra
"Escucha registrada · Agregar detalles" en lugar de abrir el formulario.

**Créditos (`feat.`):** cada canción con colaboración muestra el crédito reconstruido
(ej. "Pink Floyd feat. Roger Waters"), enlazado al perfil del artista credited. Un track
sin créditos adicionales (el caso normal) no muestra nada extra — el crédito solo aparece
cuando aporta información sobre-y-encima del artista principal del álbum.

**Álbum sin ediciones ingeribles:** MusicBrainz no tiene ninguna `release` utilizable para
ese `release_group`. Estado vacío claro, no una pantalla en blanco ni un error genérico
(`NO_EDITIONS_FOUND`).

**Ediciones alternativas (japonesa, remaster, deluxe):** hoy se ingiere y muestra una sola
edición por álbum. Decidido en `redesign-album-page`: las ediciones **no** tienen página
propia ni cambian la tracklist principal; se listan en la pestaña Ediciones y las pistas
que agregan las ediciones ampliadas se muestran en secciones desplegables de la pestaña
Canciones. Los datos llegan con `enrich-album-editions-and-credits`.

## 3b. Detalle de canción — ficha compacta

Nació mínima (`rebalance-catalog-detail-pages`); desde `redesign-song-page` (2026-09) es una
**ficha compacta de biblioteca**, coherente con el álbum y **sin pestañas** (una canción tiene
cerca de un tercio del contenido de un álbum). Reutiliza los componentes del álbum. De arriba
hacia abajo:

> **Modernización (noviembre 2026, `modernize-song-page-phase1..3`).** Tras la auditoría y los mockups de
> `mockups/song-2026-11/`, el usuario eligió **D · Mezcla**: la cabecera de C (una tarjeta, que se distingue de la portada
> del álbum) y el cuerpo de A. **Fase 1** (hecha): contenedor de 88rem y una **tarjeta** con la carátula (≤ 250 px, enlaza al
> disco), la identidad, la **ficha en dos columnas** (duración, disco, escrita por, pista "N de M", género, primera aparición
> —solo la fecha si es el disco principal—, producción con hasta 2 productores, versión y "N versiones →") y una columna
> lateral con **«Recorrer el disco»** (pista anterior y siguiente; reemplaza la franja de la tira) y la acción principal:
> **«Valorar esta canción»** para el visitante (al inicio de sesión, en lugar del panel) o el panel "Tu relación" sin caja.
> Sin ninguna actividad ni listas, el bloque de comunidad no se dibuja. **Fase 2** (hecha): Composición y Créditos sin caja
> (filas con filete; Intérpretes y el resto en dos columnas desde `xl`) y, a su lado, la columna **«En el disco»**: las pistas de la
> edición representativa con número, título y duración, esta marcada y sin enlace, «Disco N» en varios medios y «N pistas ·
> total» (con «≈» si falta alguna duración); con más de 20 pistas, 5 antes y 5 después y «Ver las N pistas en el disco». Sale de la
> misma consulta que «Recorrer el disco». Los títulos de sección pasan a 24 px en negrita. **Fase 3** (hecha): «Aparece en» como
> **franja de carátulas** (la de la discografía del álbum: todos los discos por tipo y fecha, tipo bajo la fecha si no es de estudio,
> «Primer lanzamiento» y un resumen por tipo junto al título, sin «+N»); en Versiones, un disco con una sola grabación que no agrega
> nada al título enlaza a esa versión y muestra su duración (nunca «Ver versión»; las demás sin agregado son «Grabación N»), y la
> columna se llama «Duración y variantes»; el título de los comentarios toma la escala de las secciones (prop `headingClassName`
> de `Comments`; álbum y artista no cambian). Con esto la modernización de la canción queda completa. Ajuste posterior
> (`fix-song-card-height`): con sesión, el panel "Tu relación" va fuera de la tarjeta, en la columna derecha del cuerpo encima de
> «En el disco» (en el teléfono, justo después de la tarjeta), para que su alto no estire la cabecera. Los puntos de abajo describen lo anterior que sigue vigente.

- **Cabecera**: carátula del **disco principal** (el primer disco de estudio que contiene la
  grabación; si no hay, el más temprano), que enlaza a ese disco; antetítulo "Canción" (la posición y
  el disco los nombran la tira y las migas); título, artistas, **ficha técnica** (duración,
  "Escrita por" solo con nombres, primera aparición —con su tipo, "(single/EP)", cuando no es el
  disco principal— y, si es una versión, "Versión en vivo de *X*" / "Versión de *X* (*Artista*)"
  con enlace a la original) y **bloque de comunidad**: valoración media (desde 5 valoraciones),
  reacción común (desde 5 reacciones públicas del diario), "favorita de" ("<5" por debajo del
  umbral) y "Aparece en N listas". Las tarjetas siempre muestran la cantidad real y "—" cuando no
  hay valor; si no hay media, reacción predominante ni favoritas, se reemplazan por una sola
  línea ("Todavía hay poca actividad de la comunidad · 1 valoración") (`polish-song-header`).
- **Panel "Tu relación"** al costado: estrellas **siempre visibles** con el puntaje detallado
  como "88/100" (mismo control y diálogo que el álbum), Escuchas en dos líneas fijas ("Escuchas ·
  + Registrar escucha" y "3 · última: Obsesión, 12 sep · Ver en tu diario →"; la reacción se
  elige en el formulario del diario), Favorita como fila compacta con un conmutador, y Listas (el
  mismo selector del álbum, con listas de canciones y sin Caminos). Sin reseña, Pendiente ni
  colección.
- **Tira de pistas** (desde la Fase 1, «Recorrer el disco» en la tarjeta; la posición "N de M" va en la ficha):
  "Anterior" / "Siguiente" con el número separado del título ("2 · Tears") y toda el área clicable; en los
  extremos, "Inicio del disco" / "Fin del disco". Cruza discos y no aparece si la grabación no
  está en la lista de la edición representativa (por ejemplo, una pista adicional de otra
  edición).
- **Composición** (autores de la obra con sus roles, solo cuando los roles difieren entre
  autores; si no, la ficha ya lo dice) y **Créditos de esta grabación**, apilados a ancho
  completo. Los créditos van **una persona por fila** (nombre | roles, 4 roles y "+N", que
  desplegado ofrece "ocultar"), con
  Intérpretes en una columna —integrantes primero, en la tipografía destacada, separados de los
  invitados— y Producción, Sonido y Otros en la otra; Sonido ordena por rol (mezcla,
  masterización, grabación, ingeniería, programación) y contrae las asistencias en "+N
  asistentes", que desplegado dice "Ocultar asistentes" (`polish-song-credits-strip`,
  `polish-song-appearances-versions`). Los créditos de todo el disco no se repiten: un
  enlace lleva a la pestaña Créditos del álbum. Si alguien llega a la canción sin pasar por el
  álbum, la página agenda en segundo plano la sincronización de créditos y autoría del disco
  principal.
- **"Esta grabación aparece en"**: los discos que contienen esta misma grabación, por tipo
  (estudio, singles y EP, recopilaciones, en vivo y otros), en una franja de carátulas (Fase 3), con mes y año
  cuando la fecha los tiene y la marca "Primer lanzamiento" (fecha completa como ayuda) en el más
  temprano.
- **"Otras versiones de la canción"**: las demás grabaciones de su obra, por grupo —
  Versiones de otros artistas (`cover`), En vivo (`live`) y Otras grabaciones (sin marca) — según
  los atributos de MusicBrainz, sin deducir nada (ADR 0020). Cada grupo es una pestaña (un grupo
  único va como subtítulo) con una tabla de una columna: una fila por disco (Año | Disco |
  Grabaciones, más Artista en los covers) con sus grabaciones como variantes enlazadas —lo que
  el título agrega al de la canción, "version 1", o "Grabación N"; con una sola grabación sin agregado, el
  disco enlaza a ella y se ve su duración (Fase 3)— y "+N más" pasados 10 discos (`song-versions-tabs`).
- **Comentarios** al final. Sin reseñas de canción.

## 4. Navegación por membresías (banda → integrantes) — diferida a Fase 4

**Problema detectado en la Etapa 3.6.** Los créditos del tracklist solo hacen navegables a los
artistas con rol `featured` (colaboraciones). En un álbum de una banda, los integrantes —p. ej.
Roger Waters en un álbum de Pink Floyd— **no figuran como `featured`** en MusicBrainz: el
`artist-credit` de cada canción es únicamente la banda. Por eso no existe un enlace desde el
álbum hacia el perfil del integrante. Se verificó con datos reales: Roger Waters tiene **0
créditos `featured`** en toda la base. Además, la discografía del perfil
(`findOrIngestDiscography`) solo incluye álbumes donde el artista aparece directamente en el
`artist-credit`, así que tampoco muestra los álbumes de las bandas a las que pertenece la persona.
Como consecuencia, el caso de referencia del proyecto ("doble discografía solista y de banda") no
queda completo con los créditos de canción.

**Solución implementada.** Implementar la navegación por membresía usando la tabla `membership`
(persona ↔ grupo, ver `03-data/sql-model.md`):

- El perfil de un **grupo** muestra a sus integrantes, con enlaces a cada perfil de persona.
- El perfil de una **persona** muestra su discografía solista **y** la de los grupos a los que
  pertenece, en la misma pantalla y agrupada por categoría — exactamente lo que define
  `01-domain/domain-model.md` y el ADR 0004.
- La consulta de discografía por membresía **completa** a `findOrIngestDiscography`, no lo
  reemplaza: se conserva el patrón de cacheo bajo demanda y no se añaden llamadas extra a
  MusicBrainz para resolver la pertenencia (la relación vive en la base propia).

La primera visita a un artista con `memberships_synced_at` nulo solicita sus `artist-rels` una sola
vez, filtra `member of band`, consolida roles y fechas conocidas, y persiste la relación de forma
idempotente. La ingesta ocurre antes de leer memberships y antes de componer la discografía. La
sincronización se ejecuta en una transacción con lock por artista: reconcilia relaciones ausentes sin
afectar memberships de otros artistas y marca el flag solo al terminar. Si la llamada externa falla,
la transacción revierte y la marca permanece nula para permitir reintentar; una lectura ya sincronizada
es exclusivamente local.

Esta extensión pertenece a Fase 4, acompaña el trabajo sobre las vistas de artista/álbum/canción y
no depende de autenticación.

## Casos límite conocidos (heredados del modelo de datos)

- **Re-grabación, remix o versión en vivo** de una canción aparecen como una entrada
  separada en el tracklist de su propio álbum — nunca se fusionan con la canción original
  (son `RECORDING` distintos por diseño, ver `business-rules.md`). Se conectan por su **obra**:
  la página de cada una lista las demás en "Otras versiones" y, si MusicBrainz marca el vínculo
  como `live` o `cover`, enlaza a la original (ADR 0020).
- **Versiones sin marcar**: muchas tomas en vivo o demos llegan de MusicBrainz sin el atributo
  `live` en su vínculo con la obra. Se muestran en "Otras grabaciones", sin deducir su tipo.
- **Grabación sin obra** (el 56 % tiene obra en la base de scratch, 2026-09): la canción no
  muestra "Otras versiones" ni línea de versión.
- **Remaster de audio** de una canción existente **no** genera una entrada nueva en
  ningún listado — es la misma canción, mismo `RECORDING`, sin importar la edición.
- **Artista credited aún no visitado** (`type = 'unknown'`): si un usuario llega al perfil
  de un artista que solo existía como stub de un crédito ajeno, se enriquece automáticamente
  antes de responder — nunca debería verse un perfil con datos "a medias" en pantalla.

## Fuera de alcance de este documento

Valoración, comentarios, listas, favoritos y actividad social — ver
`ratings-and-reviews.md`, `lists-and-favorites.md` y `activity-feed.md` (Fases 4-5).

## Internacionalización (i18n)

El catálogo navegable soporta múltiples idiomas (español e inglés inicialmente). La
internacionalización aplica únicamente al *chrome* de la interfaz — etiquetas de UI,
botones, mensajes de estado y error. Los datos del catálogo musical (nombres de artistas,
títulos de álbumes/canciones, biografías) **no se traducen** y se muestran tal cual
llegan de MusicBrainz. Ver `02-architecture/i18n.md` para la arquitectura completa.
