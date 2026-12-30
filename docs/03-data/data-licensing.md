# Licencia de datos — music-platform

Tres capas distintas, cada una con reglas propias. Es el punto donde más proyectos similares se meten en problemas legales sin darse cuenta, porque se asume que "es de MusicBrainz" implica una sola licencia uniforme.

## A) Metadata de MusicBrainz (nombres, discografías, relaciones)

La base se divide en dos licencias:
- **Datos "core"** (la mayoría): CC0 — dominio público, uso libre incluso comercial, sin restricciones.
- **Datos suplementarios** (parte de las relaciones/anotaciones editadas por la comunidad): CC BY-NC-SA 3.0 — exige atribución, prohíbe uso comercial, y obliga a compartir cualquier derivado bajo la misma licencia.

**Qué usamos (cambio `enrich-album-editions-and-credits`):** ediciones, sellos, números de
catálogo, formatos y las relaciones artista ↔ edición/grabación de los créditos de personal
(instrumentos, voz, producción, ingeniería, arte) son datos centrales de MusicBrainz (CC0). No
se ingieren anotaciones, tags ni ratings de MusicBrainz, que son los datos suplementarios.

**Índice local de búsqueda (cambio `add-mb-search-index-phase1`):** se carga solo de `mbdump.tar.bz2`, el volcado central (CC0). El
cargador rechaza las tablas de `mbdump-derived` (CC BY-NC-SA); el número de ediciones y la fecha de cada disco se calculan desde las
tablas centrales.

**Implicancia práctica:** no bloquea el MVP. El riesgo aparece solo si el proyecto monetiza usando específicamente esos datos suplementarios a gran escala — en ese punto, MetaBrainz ofrece licenciamiento comercial directo.

## B) El servicio API en vivo (distinto de los dumps descargables)

La API en vivo de musicbrainz.org tiene términos propios, separados de la licencia de los datos: uso no comercial es gratuito; uso comercial requiere contactar a MetaBrainz para un plan pagado. El patrón de cacheo bajo demanda (Fase 2 del roadmap) consulta esta API en vivo, así que esta distinción aplica directo a la arquitectura del proyecto.

**Dos caminos al momento de monetizar:**
1. Contratar el plan comercial de MetaBrainz, o
2. Auto-hospedar un espejo de la base usando los dumps CC0 — ahí ya no se depende del servicio en vivo, solo de la licencia de los datos.

**Reglas técnicas obligatorias mientras se use la API en vivo:**
- Máximo 1 request/segundo por IP.
- `User-Agent` identificable (nombre de la app + forma de contacto) — un `User-Agent` genérico entra en la lista de "anónimos" y recibe throttling agresivo.

## C) Cover Art Archive — el punto de mayor exposición legal

La metadata de qué imágenes existen es abierta, pero **las imágenes en sí son portadas de discos con copyright de las disqueras** — están explícitamente marcadas como copyrighted, no CC0. No es lo mismo que la metadata textual de A y B.

**Decisión de producto adoptada:** tratarlas como Wikipedia trata las portadas de álbum — uso de baja resolución, con fines de identificación/catalogación del contenido, no como elemento decorativo a resolución completa. Es la práctica estándar de la industria (Discogs, RateYourMusic, Last.fm operan así) y la ruta más defendible sin pagar licencia por portada.

**Carátulas como fondo de la portada del artista** (cambio `modernize-artist-page-phase1`): la portada de la página de artista
usa de fondo las carátulas de la discografía principal de ese mismo artista, siempre las miniaturas de 250 px (espejo o CAA) que la
discografía ya muestra: en un muro atenuado con celdas de menos de 250 px, o la del último trabajo ampliada pero desenfocada (solo color) junto
a fundas de como mucho 280 px. Identifican la obra del artista de la página, como el muro de la portada de Inicio; nunca se usa otra
resolución ni carátulas de otros artistas. La portada de la página de álbum (cambio `modernize-album-page-phase1`) usa de fondo la
miniatura de ese mismo disco, ampliada pero desenfocada (solo color), y la muestra legible en su funda a lo sumo a 250 px.

**Política vigente — espejo propio de baja resolución (ADR 0018):** la app mantiene un espejo
de la miniatura `front-250` en Object Storage (R2 detrás del CDN de Cloudflare) bajo condiciones
verificables que hacen defendible alojar copias:

- solo baja resolución (`front-250`), recodificada a WebP con lado mayor ≤250 px; nunca otra
  variante ni resolución completa;
- el espejo **sigue a la fuente**: una revalidación periódica vuelve a consultar CAA y borra o
  reemplaza la copia si la portada fue retirada o cambió;
- **retiro a pedido**: existe un procedimiento inmediato que borra la copia y marca el álbum
  para que no se vuelva a resolver, y el **contacto público de retiro es un requisito técnico de
  habilitación** del espejo (`COVER_ART_TAKEDOWN_EMAIL`, publicado en el bloque de atribución del
  footer);
- **sin exposición como colección**: las carátulas se sirven solo por su URL exacta, en el
  contexto de su álbum; no hay endpoint que liste o permita descargar en bloque;
- la **atribución** de siempre (bloque del footer) se mantiene.

El espejo se habilita solo con storage configurado **y** el contacto de retiro presente; si falta
cualquiera de los dos, la app vuelve al hotlink y no aloja copias. La medición que activó la
reevaluación (riesgo 9) y las decisiones completas están en
`docs/02-architecture/adr/0018-espejo-de-caratulas.md`. Los gates de monetización de abajo siguen
vigentes.

**Color derivado de la carátula** (cambio `redesign-collection-vitrina-phase3`): de cada miniatura se guarda un único color, el que
más superficie ocupa, para pintar los lomos de la colección física. No permite reconstruir la imagen, no se presenta como el color
real del disco y un retiro a pedido lo borra junto con la copia.

**Imágenes para compartir (cambio `add-share-foundation`, ADR 0049):** las imágenes de 1200×630 que
acompañan un enlace compartido usan las mismas miniaturas, bajo estas condiciones adicionales:

- a lo sumo **4 carátulas por imagen**, cada una a **≤250 px y nunca ampliada**, identificando su
  disco dentro de un objeto concreto (un álbum, un género, una ceremonia, una clase de salón, una
  colección); es la única excepción a "sin exposición como colección". Una Lámina de discografía también junta hasta 10 (ADR 0053). Una Lámina armada por una persona puede juntar hasta 10
  (ADR 0051): un Top N, una tier list o un año en discos (curado por su dueño con su Top 5 y sus ocultos), que con más de 10 discos llevan el resto
  como fichas de texto, sin carátula;
- la imagen lleva su **línea de créditos** (Cover Art Archive y MusicBrainz; la foto de un artista,
  con su autor y licencia de Commons), porque sale de la app sin el bloque de atribución del footer;
- la respuesta **no expone** las URL ni las claves de las carátulas que contiene;
- un **retiro a pedido** deja la carátula fuera de toda imagen nueva; las ya publicadas en redes
  quedan fuera del alcance de la app, igual que cualquier captura de pantalla.

**Géneros y etiquetas (cambio `enrich-artist-profile`):** los géneros de MusicBrainz son una
lista curada de **etiquetas**, así que son datos suplementarios (CC BY-NC-SA 3.0, no comerciales).
No se ingieren; la fuente de los géneros del artista queda pendiente (la alternativa CC0 es la
propiedad de género de Wikidata, D).

**Géneros resueltos (cambio `add-genre-taxonomy`, ADR 0023):** se separan dos cosas que
MusicBrainz publica con licencias distintas.

- **La taxonomía** (la lista de géneros con su MBID y sus relaciones "subgénero de", "fusión de"
  e "influido por") viene del **dump core** (`mbdump.tar.bz2`, tablas `genre`, `l_genre_genre`,
  `link`, `link_type`): **CC0**. Se genera offline a `data/genres/taxonomy.json`.
- **Los votos de género por artista, álbum o grabación** (`inc=genres`, tablas `*_tag` del dump
  `mbdump-derived`) siguen siendo **CC BY-NC-SA 3.0** y **siguen sin ingerirse**: ninguna request
  pide `genres` ni `tags` (un test del cliente lo verifica).
- **Los géneros de cada artista y álbum** salen de **Wikidata P136 (CC0)**, igual que los nombres
  de los géneros en español (P8052). Se llega a Wikidata solo por la relación `wikidata` que
  MusicBrainz declara para el artista o el álbum (D).

- **Los votos de la comunidad** (cambio `add-genre-votes`, ADR 0025) son datos **propios** de la plataforma, generados
  por sus usuarios; no tienen relación con los votos de MusicBrainz, que siguen sin ingerirse.

Todo lo que se guarda de géneros es CC0 o propio; no se suman obligaciones de atribución.

## D) Wikidata, Wikipedia y Wikimedia Commons (perfil de artista, ADR 0021)

Se llega a las tres solo desde la relación `wikidata` que MusicBrainz declara para un artista.
Cada una tiene su licencia:

- **Wikidata** (descripción corta, lugar de nacimiento o formación, enlaces a los artículos):
  CC0, uso libre sin atribución obligatoria.
- **Wikipedia** (resumen del artículo): texto **CC BY-SA 4.0**. Toda superficie que muestre el
  resumen incluye la atribución visible "Fuente: Wikipedia" con enlace al artículo y a la
  licencia. El texto no se modifica ni se traduce; la cabecera muestra un fragmento que enlaza al
  texto completo.
- **Wikimedia Commons** (foto del artista): **licencia por archivo**. La foto es la de la propiedad de
  imagen de Wikidata o, si quien cura publicó una sugerencia, el archivo elegido (ADR 0070). En los dos
  casos solo se acepta con una licencia libre verificada en sus metadatos (dominio público, CC0, CC BY o
  CC BY-SA en cualquier versión); se rechaza lo marcado como no libre o sin licencia. Quien sugiere solo
  pega un enlace: no sube contenido ni concede derechos (lectura propia, sin revisión legal). Se guardan autor, licencia y enlaces al archivo y a la licencia, y la página del
  artista muestra el crédito bajo la foto. Nunca se usa la miniatura del resumen de Wikipedia, que
  puede ser una imagen de uso justo. Se sirve una miniatura de a lo sumo 500 px.

**Textos de género (ADR 0027):** la introducción de Wikipedia del género (es y en) también es **CC BY-SA 4.0**.
Se llega al ítem solo por `genre.wikidata_id` (la declaración P8052 atada al MBID, nunca por el nombre), se guarda sin
modificar ni traducir, y toda página que lo muestra incluye junto al texto «Fuente: Wikipedia» con enlace al artículo
(con su título, que puede diferir del nombre mostrado) y a la licencia. No hay retiro a pedido: un texto equivocado se
corrige en la siguiente sincronización (30 días) o con `scripts/backfill-genre-about.ts --force --slug`.

**Retiro a pedido:** `scripts/takedown-artist-photo.ts` quita la foto de un artista (también una
elegida) y lo marca para que ni el enriquecimiento ni una sugerencia le vuelvan a asignar una.

**Reglas técnicas:** User-Agent con contacto (`WIKIMEDIA_USER_AGENT`), requests serializadas y
`maxlag` en la API de Wikidata, según la política de uso de las APIs de Wikimedia.

## E) ListenBrainz (calendario de lanzamientos de Inicio, ADR 0029)

Del proyecto ListenBrainz (MetaBrainz) se usan dos endpoints públicos: el feed "Fresh Releases"
(lanzamientos recientes y próximos) y la popularidad de artistas. Sus datos son **CC0**: salen de
MusicBrainz (mismos MBID) y de las estadísticas agregadas de ListenBrainz, sin atribución obligatoria.
No se guarda ninguna escucha ni dato de usuarios de ListenBrainz: solo el título, el crédito, la fecha,
el tipo, si hay carátula y la cantidad de oyentes del artista, en `release_calendar_entry`.

La carátula del riel no viene de ListenBrainz: sale del pipeline de Cover Art Archive de siempre
(miniatura de 250 px, espejo, retiro a pedido; sección C).

**Reglas técnicas:** User-Agent con contacto (`LISTENBRAINZ_USER_AGENT`), requests en serie y
reintento ante 429/503; un fallo conserva el calendario anterior. La verificación de los finalistas
pasa por el cliente de MusicBrainz y su límite de 1 request por segundo (sección B).

## F) setlist.fm (enlace a los conciertos del artista, sin su API)

La ficha del artista enlaza a sus conciertos en setlist.fm (fila **En vivo**, cambio
`add-setlistfm-artist-link`). La URL sale de la relación `setlistfm` que declara MusicBrainz (sección A) y se
guarda en `artist_link` como un enlace curado más; sin ella, se enlaza a la búsqueda por nombre en setlist.fm.
**No se usa la API de setlist.fm ni se muestra ningún dato suyo**: es solo un enlace saliente.
En "Mis conciertos" (`add-my-concerts`, ADR 0056) la persona puede pegar el enlace a un setlist: es un dato
suyo, se guarda tal cual y tampoco se consulta setlist.fm.

Se descartó a propósito integrar su API (pestaña con la lista de conciertos): exige clave, tiene cuota
diaria, solo se permite para uso **no comercial**, obliga a atribuir con los enlaces que entrega y prohíbe
guardar los datos más allá de una caché corta. Si algún día se usa, hay que revisar sus términos de API
(`https://www.setlist.fm/help/terms`) y sumarla a los gates de monetización.

### Eventos de MusicBrainz (conciertos compartidos, `add-shared-concerts-phase1`, ADR 0057)

Los conciertos compartidos se siembran con los eventos de MusicBrainz (`/ws/2/event`), datos **CC0** como el resto de
su metadata (sección A), por el mismo cliente y su límite de 1 request por segundo (sección B). Se guardan nombre, tipo,
fecha, recinto, ciudad y cartel; la atribución general del pie a MusicBrainz los cubre, y la pestaña dice "Conciertos de
MusicBrainz (CC0)".

Desde `add-shared-concerts-phase3` (ADR 0059) el mismo browse trae las giras (series) y las relaciones entre eventos
(festival y sus partes), también CC0; la página de una gira dice "Giras de MusicBrainz (CC0)". El enlace "Agregar a
MusicBrainz" solo abre su formulario precargado: el servidor no envía datos.

## Dónde se materializa la atribución

El bloque de atribución del **pie de página global** (`src/components/layout/Footer.tsx`,
cambio `add-site-footer`, reducido por `add-info-and-legal-pages`, ADR 0060) es el punto visible y persistente donde
se cumplen A, B y C. Es deliberadamente corto y sin encabezado: nombra y enlaza a MusicBrainz (en su mayoría CC0), al Cover
Art Archive (baja resolución, copyright de sus titulares) y a la MetaBrainz Foundation, más la aclaración de no afiliación y,
si está configurado, el contacto de retiro de carátulas. **No puede quitarse del pie**: es lo que hace visible la fuente en cada
página que muestra sus datos. El detalle largo (qué se usa de cada fuente, cada licencia, cómo se obtiene, límites, cómo corregir
un dato o pedir un retiro) vive en la página `/about/data-sources` (`messages/{es,en}/info.json › dataSources`), que cuelga de
«Acerca de» y no se enlaza desde el pie. Si cambian las condiciones de licencia de MetaBrainz, hay que actualizar **los dos**: la
clave `attribution` de `messages/{es,en}/footer.json` y esa página. Si cambia lo que se usa de una fuente (secciones A–F de este
documento), también la página y su fecha en `src/lib/info-pages.ts`.

El pie tiene una variante reducida (`<Footer variant="minimal">`, pantallas de foco como `/welcome`,
cambio `focus-chrome-on-welcome`) que **conserva** este bloque de atribución: reducir la navegación
de una pantalla nunca debe quitar la atribución de las fuentes cuyos datos o carátulas muestra.

La atribución de Wikipedia y de las fotos de Commons (D) no va en el footer: es por contenido y
se muestra junto al resumen y bajo la foto, en la página del artista, y junto al texto «Sobre el género» en la
página de género. Las fotos de artista de un duelo (su página, Inicio y la tanda de Torneos) llevan debajo una línea con autor y licencia,
con enlaces al archivo y a la licencia; las del cuadro o del torneo en vivo destacados en Torneos, un desplegable «Créditos de las fotos»
con lo mismo (`src/components/duels/PhotoCredits.tsx`). La sección «Torneos» del perfil y `/users/<nombre>/games` llevan el mismo
desplegable con las fotos que muestran sus tarjetas (`redesign-profile-tournaments`), y también el cruce y las Escenas de
`/explore`, cada uno el suyo (`redesign-explore-genre-portraits`, `redesign-explore-cross-phase1`) y el Resumen de la página de género (`modernize-genre-page`), donde la primera oración de Wikipedia
de la portada va sin modificar y enlaza a la atribución completa, en la misma página.

El cuadro de una persona muestra caras de sus participantes (`redesign-bracket-play`): su página y la pública llevan el mismo desplegable, y
bajo el campeón va su crédito directo. Jugar el cuadro es una pantalla completa que **tapa el pie**: por eso repite dentro, en «Ayuda y
créditos», la atribución del pie (`src/components/layout/SourceAttribution.tsx`), y cada duelo lleva a la vista los créditos de sus dos
fotos. Una pantalla nueva que tape el pie debe hacer lo mismo. La página de un torneo en vivo (`redesign-live-page`) lleva el mismo desplegable
con todos sus participantes, y el crédito directo bajo el campeón. Las carátulas no pasan de 250 px ni se amplían.

## G) Discos cargados a mano (ADR 0066)

Quien cura el catálogo puede agregar un disco que no está en MusicBrainz a partir de un enlace (por ejemplo Discogs, el
sello o la página del artista). Se copian **solo hechos** (título, tipo, fecha, canciones y duraciones); **nunca imágenes**
ni textos descriptivos. El servidor guarda el enlace y no lo visita. La ficha enlaza la fuente. De Discogs, sus volcados
mensuales son CC0, pero sus imágenes y otros datos restringidos no: no se copian. Al vincular el disco con MusicBrainz,
sus datos pasan a ser los de la fuente.

## H) Correcciones locales (ADR 0072)

Quien cura puede corregir un dato de ficha (nombre, país, lugares, fechas, título, tipo, duración) respaldado por un
enlace que la ficha muestra. Igual que en G), del enlace se toman **solo hechos** y el servidor no lo visita. Esos valores
dejan de ser los de MusicBrainz hasta que se quita la corrección, y la ficha lo dice.

## I) Videos de concierto y «Dónde verlo» (ADR 0080)

La plataforma no aloja, reproduce ni descarga videos: solo enlaza a proveedores oficiales de una lista cerrada. De MusicBrainz
se toman los medios de las ediciones (formato de video) y sus relaciones de compra o streaming; del enlace sugerido por una
persona se guarda la URL, que el servidor no visita. El conteo de clics es agregado por enlace y día, sin datos personales.
Cualquier acuerdo para alojar o transmitir contenido exige licencia propia y queda fuera de este cambio.

## Gates a revisar antes de monetizar

1. ¿El proyecto necesita plan comercial de API de MusicBrainz, o conviene auto-hospedar el espejo de datos?
2. ¿Se sigue respetando la política de carátulas en baja resolución como decisión de producto, no solo como optimización técnica?
3. Si en algún momento se necesita cover art en alta resolución sin esta limitación, evaluar licenciamiento directo con sellos o un proveedor de metadata comercial.
