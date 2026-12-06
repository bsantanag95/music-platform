## MODIFIED Requirements

### Requirement: Escala de la casa
El sistema SHALL derivar la escala de color de la nota 1–100 de la escala de niveles (`score-levels`): siete tramos
alineados a los rangos de las estrellas, 91–100, 81–90, 71–80, 61–70, 41–60, 21–40 y 1–20, con los colores y el
contraste de sus niveles. Solo el tramo 91–100 SHALL usar un tono dorado. Cada tramo SHALL garantizar un contraste
de al menos 4.5:1 entre el número y su fondo. Una nota expresada solo en estrellas SHALL ubicarse en
el tramo de su rango y mostrarse como estrellas; el sistema SHALL NOT derivar un número 1–100 de las
estrellas para mostrarlo. La leyenda SHALL mostrar los tramos como rangos numéricos, no como
adjetivos ni como nombres de nivel.

#### Scenario: Nota detallada
- **WHEN** se ubica una nota de 86
- **THEN** cae en el tramo 81–90 y se muestra el número 86

#### Scenario: Solo estrellas
- **WHEN** se ubica una valoración de 4.5★ sin nota detallada
- **THEN** cae en el tramo 81–90 y se muestra "4.5★", sin ningún número 1–100

#### Scenario: Dorado reservado
- **WHEN** se colorean notas de 95 y de 88
- **THEN** solo la de 95 usa un tono dorado

#### Scenario: Notas bajas separadas
- **WHEN** se colorean notas de 35 y de 15
- **THEN** caen en los tramos 21–40 y 1–20, con colores distintos

#### Scenario: Mismo color que la biblioteca
- **WHEN** se colorea una nota de 72 en una imagen y en `/me/ratings`
- **THEN** las dos usan el color del nivel Medio alto

### Requirement: Caché versionada por contenido
La URL de cada imagen SHALL incluir una versión derivada de los datos que la imagen muestra y de la versión de la
escala de la casa (que cambia cuando cambian sus tramos o colores). Con
versión, la imagen de un objeto de catálogo (álbum, canción, artista, género, premios, salones y colecciones de Explorar) SHALL
servirse con `Cache-Control: public, max-age=31536000, immutable`; lo que es de una persona SHALL llevar siempre la caché corta, porque
moderación o su dueño pueden cerrarlo; un
cambio en los datos visibles o en la escala SHALL producir una versión distinta. Sin versión o con una versión que no
coincide con los datos actuales, el sistema SHALL generar la imagen con los datos actuales y servirla
con una caché corta. Si alguna imagen con URL (carátula, foto o avatar) no se pudo obtener, la respuesta SHALL
llevar la caché corta aunque la versión coincida, para que el CDN no congele la versión con el recuadro
tipográfico; un fallo al obtener una imagen SHALL recordarse a lo sumo 5 minutos antes de reintentarse.

#### Scenario: Carátula que no se pudo obtener
- **WHEN** CAA no responde a tiempo al generar la imagen de un género con la versión vigente
- **THEN** la imagen sale con el recuadro tipográfico de ese disco y con una caché corta, no inmutable

#### Scenario: Cambio de carátula
- **WHEN** cambia la carátula de un álbum
- **THEN** la página del álbum anuncia una URL de imagen con otra versión

#### Scenario: Versión vieja
- **WHEN** un crawler pide la imagen con una versión que ya no coincide
- **THEN** recibe la imagen con los datos actuales y una caché corta

#### Scenario: Reseña oculta después de compartirse
- **WHEN** se pide la imagen de una reseña con la versión vigente
- **THEN** la respuesta lleva la caché corta, no inmutable

#### Scenario: Tipo nuevo
- **WHEN** un tipo de objeto no está en la lista de catálogo
- **THEN** su imagen lleva la caché corta

#### Scenario: Cambio de la escala
- **WHEN** cambian los colores de la escala de la casa y un álbum no cambió sus datos
- **THEN** la página del álbum anuncia una URL de imagen con otra versión, y la URL anterior ya no se sirve como inmutable

### Requirement: Imagen de una tier list
El sistema SHALL generar la imagen de una tier list con sus siete niveles en orden, vacíos incluidos, cada uno con su etiqueta sobre el color de
su tramo de la escala de la casa, que no cambia con la etiqueta. La bandeja SHALL NOT aparecer. Los primeros 10 discos, desde el nivel más alto y
en su orden, SHALL llevar carátula; el resto SHALL ir como ficha de texto con su título. La imagen SHALL llevar título, nombre y `@usuario`, firma y
créditos, y las notas solo si la tier list las muestra. Los formatos SHALL ser `post` (por defecto), `link` y `story`; en `link`, los tres primeros
niveles con discos. Una tier list que un anónimo no puede ver SHALL responder con la imagen genérica.

#### Scenario: Más de 10 discos
- **WHEN** se genera la imagen de una tier list con 14 discos en niveles
- **THEN** los 10 primeros desde S llevan carátula y los otros 4 van como fichas de texto

#### Scenario: Bandeja
- **WHEN** una tier list tiene 3 discos en la bandeja
- **THEN** la imagen no los muestra

#### Scenario: Etiqueta cambiada
- **WHEN** el dueño renombra el nivel S como "Dios"
- **THEN** la imagen muestra "Dios" sobre el color dorado del tramo 91–100

#### Scenario: Formato ajeno
- **WHEN** se pide la imagen `square` de una tier list
- **THEN** la respuesta es `400` con `VALIDATION_ERROR`

#### Scenario: Siete niveles
- **WHEN** se genera la imagen `post` de una tier list con discos solo en S y en F
- **THEN** la imagen muestra las siete filas, de S a F, con F en el color del tramo 1–20
