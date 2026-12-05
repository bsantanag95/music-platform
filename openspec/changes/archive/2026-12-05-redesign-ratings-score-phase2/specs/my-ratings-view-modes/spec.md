## REMOVED Requirements

### Requirement: Resumen con promedio e histograma de estrellas
**Reason**: La persona eligió «Tu escala» (mockup D, 2026-12-04): la cabecera de «Mis valoraciones» describe la
escala 1–100 con la paleta de niveles, y el filtro de estrellas pasa al panel «Filtros».
**Migration**: «Tu escala con media, regla y niveles» reemplaza el resumen; el filtro de estrellas está en «Barra
única con el panel Filtros». Los enlaces con `?stars=` siguen funcionando.

### Requirement: Barra de filtros homogénea
**Reason**: La barra pasa a una sola fila con un panel «Filtros» y el filtro de estrellas deja de ser el histograma;
dos escenarios nombraban la barra del histograma.
**Migration**: Ver «Barra única con el panel Filtros», que conserva el nombre visible de cada selector, el
«Limpiar filtros», el debounce del buscador y el estado en la URL.

### Requirement: Áreas táctiles con puntero grueso
**Reason**: Nombraba las barras del histograma, que desaparecen.
**Migration**: Ver «Áreas táctiles de 44 px con puntero grueso», que suma el botón «Filtros», el contador de «Tu
escala» y las cifras de la bandeja «Por afinar».

## ADDED Requirements

### Requirement: Tu escala con media, regla y niveles
Bajo el título, `/me/ratings` SHALL mostrar «Tu escala», calculada del conjunto visible (`facets.scale`, con todos
los filtros vigentes):
- la fila de contadores con el total o los resultados y el desglose por tipo, según los contadores honestos;
- el puntaje medio redondeado a entero, en un cuadro con el color de su nivel y `/100`, con la mediana y el rango
  (mínimo–máximo) en texto; sin ningún puntaje en el conjunto, un texto «Aún sin puntajes» sin cuadro de color;
- una regla de 1 a 100 con los siete tramos de nivel en su color, una marca por cada valor de puntaje usado con
  altura según su cantidad y una línea en la media; la regla SHALL ser decorativa para lectores de pantalla porque
  la leyenda y el texto llevan los mismos datos;
- la leyenda de los siete niveles, de Muy bajo a Muy alto, cada uno con su color, nombre, rango y cantidad de
  valoraciones (las sin puntaje cuentan en el nivel de su banda de estrellas); un nivel sin valoraciones SHALL
  verse atenuado;
- cuando hay valoraciones sin puntaje, un botón con su cantidad («21 sin afinar») que abre la bandeja «Por afinar»
  y le pasa el foco.
La media y la mediana SHALL derivarse de `facets.scale.scores`, así que nunca discrepan con la regla. Son de la
propia persona, no un promedio de la comunidad. Con filtros que reducen el conjunto, «Tu escala» SHALL indicar que
describe esos resultados. SHALL ocultarse con la biblioteca vacía y sin filtros, y con 0 resultados SHALL mostrar
solo la fila de contadores. Tras afinar, cambiar estrellas o puntaje, o borrar una valoración, «Tu escala», los
segmentos de tipo y las cantidades del selector de estrellas SHALL actualizarse en el lugar, sin recargar ni
reordenar la lista. La página NO SHALL mostrar el histograma ni el promedio de estrellas.

#### Scenario: Ver la escala
- **WHEN** una persona tiene puntajes 99, 86, 86 y 72 y dos valoraciones sin puntaje de 3★ y abre `/me/ratings`
- **THEN** ve la media 86 en el color de Alto, «mediana 86 · rango 72–99», marcas en 72, 86 (más alta) y 99, la
  leyenda con Muy alto 1, Alto 2, Medio alto 1, Medio bajo 2 y el resto en 0, y «2 sin afinar»

#### Scenario: Sin puntajes
- **WHEN** todas sus valoraciones tienen solo estrellas
- **THEN** «Tu escala» dice «Aún sin puntajes», la leyenda cuenta cada valoración en el nivel de su banda y el
  contador ofrece afinarlas

#### Scenario: Ajuste tras afinar
- **WHEN** afina en 77 una valoración de 4★ que no tenía puntaje
- **THEN** aparece la marca de 77, la media y la mediana se recalculan, el contador sin afinar baja en uno y la
  leyenda de Medio alto no cambia, sin que la lista cambie de orden

#### Scenario: Ajuste tras borrar
- **WHEN** borra una valoración con puntaje 95 de tipo canción
- **THEN** la marca de 95 baja o desaparece, Muy alto baja en uno y el segmento «Canciones» baja en uno

#### Scenario: Con filtros
- **WHEN** filtra por tipo «Canciones»
- **THEN** «Tu escala» se calcula solo con las canciones e indica que describe esos resultados

#### Scenario: Sin valoraciones
- **WHEN** una persona sin valoraciones abre la página sin filtros
- **THEN** no hay «Tu escala» ni histograma

#### Scenario: Accesible sin la regla
- **WHEN** un lector de pantalla recorre «Tu escala»
- **THEN** oye la media con su nivel, la mediana, el rango, cada nivel con su cantidad y el botón «2 sin afinar», y
  la regla no se anuncia

### Requirement: Barra única con el panel Filtros
La página SHALL mostrar una sola barra con el buscador, el filtro de tipo en segmentos, el selector de orden, un
botón «Filtros» y el conmutador de modo; en pantallas anchas SHALL caber en una fila. El botón «Filtros» SHALL
desplegar en el flujo de la página (no como diálogo) un panel con los selectores de Año, Década, Estrellas y
Agrupar, y SHALL exponer `aria-expanded` y `aria-controls`. El botón SHALL mostrar la cantidad de filtros activos
del panel (Año o Década, Estrellas, y Agrupar distinto de «Por tipo») y destacarse cuando hay alguno o el panel
está abierto. Si la página carga con alguno de esos filtros activos, el panel SHALL empezar abierto. El selector de
Estrellas SHALL ofrecer «Todas» y los diez valores de 5 a ½ con su cantidad (`facets.stars`); un valor sin
valoraciones SHALL estar deshabilitado salvo que sea el activo. Cada selector SHALL mostrar su nombre (Año, Década,
Estrellas, Ordenar, Agrupar) de forma visible sobre el control, sin necesidad de abrirlo. Con algún filtro activo
SHALL haber un «Limpiar filtros» visible, y uno solo (regla de un solo control). El buscador SHALL aplicarse tras
una breve pausa al escribir. Los filtros, el orden, la búsqueda y la agrupación SHALL reflejarse en la URL para
poder recargar o compartir el enlace sin perder el estado; el modo de visualización y el estado del panel NO SHALL
reflejarse en la URL.

#### Scenario: Una fila
- **WHEN** la persona abre `/me/ratings` en una pantalla de 1440 px
- **THEN** buscador, segmentos, Ordenar, «Filtros» y el conmutador de modo están en la misma fila y no hay
  histograma

#### Scenario: Abrir los filtros
- **WHEN** pulsa «Filtros»
- **THEN** el botón queda con `aria-expanded="true"` y aparece el panel con Año, Década, Estrellas y Agrupar, cada
  uno con su nombre visible

#### Scenario: Filtrar por estrellas desde el panel
- **WHEN** elige «4,5★ · 3» en Estrellas
- **THEN** la lista muestra solo las de 4,5★, la URL conserva `stars=4.5` y el botón dice «Filtros · 1»

#### Scenario: Enlace con filtros
- **WHEN** abre `/me/ratings?stars=5&group=artist`
- **THEN** el panel empieza abierto con 5★ y «Por artista» elegidos y el botón dice «Filtros · 2»

#### Scenario: Estado en la URL
- **WHEN** la persona filtra por 5 estrellas y busca "abbey"
- **THEN** la URL conserva `stars=5` y `q=abbey`, y al recargar la página ve el mismo resultado

#### Scenario: Limpiar filtros
- **WHEN** hay filtros activos y pulsa «Limpiar filtros»
- **THEN** se restablecen el buscador, los filtros, el orden y la agrupación a sus valores por defecto

#### Scenario: El modo y el panel no viajan en la URL
- **WHEN** la persona cambia de modo o abre el panel
- **THEN** la URL no cambia

#### Scenario: Valor de estrellas sin valoraciones
- **WHEN** no tiene ninguna valoración de 1★
- **THEN** la opción «1★ · 0» está deshabilitada

### Requirement: Áreas táctiles de 44 px con puntero grueso
En dispositivos con puntero grueso (`pointer: coarse`), las estrellas editables de la fila Detallada, el
conmutador de modo de visualización, los botones de puntaje (el puntaje y el guion de «sin afinar» de Detallada e
Índice, y la Ficha del muro), los segmentos de tipo, el botón «Filtros», el contador «sin afinar» de «Tu escala»,
el encabezado de la bandeja «Por afinar» y sus cifras SHALL tener al menos 44 px de alto, y cada mitad de estrella
editable SHALL medir al menos 24 px de ancho. Con puntero fino su tamaño NO SHALL cambiar. Cuando las estrellas y el
puntaje no quepan en una línea, el puntaje SHALL bajar a la línea siguiente en vez de desbordar.

#### Scenario: Teléfono
- **WHEN** la persona usa un dispositivo con puntero grueso y ve la fila Detallada
- **THEN** cada estrella editable mide 48 × 44 px, y el conmutador y el botón de puntaje miden al menos 44 px de alto

#### Scenario: Barra y bandeja en el teléfono
- **WHEN** la persona usa un dispositivo con puntero grueso
- **THEN** cada segmento de tipo, el botón «Filtros», el encabezado de la bandeja y cada cifra de la bandeja miden
  al menos 44 px de alto

#### Scenario: Ratón
- **WHEN** la persona usa un ratón
- **THEN** los controles conservan su tamaño compacto
