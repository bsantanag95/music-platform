# tier-laminas Specification

## Purpose
Dejar que una persona reparta discos o canciones en siete niveles, S a F (los tramos de la escala de la casa), para mostrar y compartir su gusto: modelo sobre `user_list`, prellenado desde la discografía de un artista, las canciones de un disco, sus valoraciones o una lista, agregado a mano, editor accesible con teclado y toque, bandeja que solo ve su dueño, página pública y "Arma la tuya" desde la de otra persona. Es una Lámina de autor que nunca escribe valoraciones (`docs/05-features/sharing.md` §4.3, D8).
## Requirements
### Requirement: Etiquetas de nivel
Cada nivel SHALL tener una etiqueta editable de 1 a 12 caracteres, sin espacios a los costados; por defecto, S, A, B, C, D, E y F. La cantidad de
niveles SHALL ser 7. Cambiar la etiqueta SHALL NOT cambiar el color del nivel, que es el de su tramo de la escala de la casa.

#### Scenario: Renombrar un nivel
- **WHEN** el dueño renombra el nivel S como "Dios"
- **THEN** la tier list muestra "Dios" en el primer nivel, con el color del tramo 91–100

#### Scenario: Etiqueta vacía
- **WHEN** el dueño intenta guardar una etiqueta vacía o de 13 caracteres
- **THEN** la API responde `400` con `VALIDATION_ERROR` y la base lo rechaza también con su `CHECK`

#### Scenario: Seis etiquetas
- **WHEN** un cliente manda seis etiquetas
- **THEN** la API responde `400` con `VALIDATION_ERROR` y la base rechazaría también un arreglo de seis

### Requirement: Prellenado desde la discografía de un artista
Al crear una tier list desde la discografía de un artista, el sistema SHALL tomar los discos de su sección principal, por año, y poner cada uno en
el nivel del tramo de la nota del dueño (la nota detallada si existe; si no, el tramo de sus estrellas): 91–100 en S, 81–90 en A, 71–80 en B,
61–70 en C, 51–60 en D, 21–50 en E y 1–20 en F. Los discos sin valorar SHALL ir a la bandeja. Con más de 50 discos, SHALL entrar primero los
valorados. La tier list SHALL nacer privada. Un artista sin discos principales SHALL responder `400` con `VALIDATION_ERROR`.

#### Scenario: Discografía valorada a medias
- **WHEN** una persona valoró un disco con 95, otro con 4★ y no valoró un tercero, y crea la tier list de ese artista
- **THEN** el primero queda en S, el segundo en A y el tercero en la bandeja, y la tier list es privada

#### Scenario: Secciones extra
- **WHEN** el artista tiene discos en vivo y recopilaciones
- **THEN** no entran en la tier list

#### Scenario: Notas bajas
- **WHEN** una persona valoró un disco con 45, otro con 1★ y otro con ½★
- **THEN** los dos primeros quedan en E y el tercero en F

### Requirement: La tier list no escribe valoraciones
Mover un disco entre niveles, a la bandeja o quitarlo SHALL NOT crear, cambiar ni borrar ninguna valoración. Cambiar después una valoración SHALL
NOT mover ningún disco de una tier list ya creada.

#### Scenario: Subir un disco
- **WHEN** el dueño mueve de A a S un disco que valoró con 85
- **THEN** su valoración sigue en 85

#### Scenario: Nota cambiada después
- **WHEN** el dueño cambia de 85 a 95 la nota de un disco que está en A
- **THEN** el disco sigue en A

### Requirement: Guardar la disposición
`PUT /api/me/cards/<id>/tiers` SHALL recibir los siete niveles y la bandeja como listas de ids de ítem y guardarlos en una sola transacción. Si
no traen exactamente los ítems de la tier list, o no traen siete niveles, SHALL responder `400` con `VALIDATION_ERROR` sin cambiar nada. Solo el
dueño SHALL poder hacerlo; para otra persona, la tier list no existe (`404`).

#### Scenario: Mover y guardar
- **WHEN** el dueño manda la disposición con un disco pasado de la bandeja a C
- **THEN** el disco queda en C, al final, y lo demás no cambia

#### Scenario: Disposición vieja
- **WHEN** el dueño manda una disposición que omite un disco de la tier list
- **THEN** la respuesta es `400` con `VALIDATION_ERROR` y nada cambia

#### Scenario: Seis niveles
- **WHEN** un editor de la versión anterior manda una disposición con seis niveles
- **THEN** la respuesta es `400` con `VALIDATION_ERROR`, nada cambia y el editor muestra su aviso de error

### Requirement: Editor accesible
`/me/cards/<id>` SHALL mostrar una tier list con sus siete niveles y la bandeja, y permitir mover cada disco a otro nivel, a la bandeja o de lugar
dentro de su nivel de dos maneras: arrastrando y soltando, y con un menú "Mover a…" en cada disco, operable con teclado y con toque. Después de
mover, el foco SHALL seguir en el disco y un aviso SHALL decir dónde quedó. El editor SHALL permitir quitar discos y editar título, etiquetas,
audiencia y notas. El dueño SHALL ver su nota real de cada disco, discreta; el editor SHALL NOT permitir cambiarla.

#### Scenario: Mover con el teclado
- **WHEN** el dueño enfoca un disco, abre "Mover a…" con Enter y elige S
- **THEN** el disco pasa al final de S, conserva el foco, se anuncia "Movido a S" y la disposición se guarda

#### Scenario: Mover con el dedo a 375 px
- **WHEN** el dueño toca un disco en la bandeja y elige B en el menú
- **THEN** el disco pasa a B, sin arrastrar

#### Scenario: Arrastrar
- **WHEN** el dueño arrastra un disco y lo suelta sobre otro disco de A
- **THEN** queda en A justo antes de ese disco

#### Scenario: Arrastrar hasta un nivel fuera de la pantalla
- **WHEN** el dueño arrastra un disco de la bandeja y lo acerca al borde superior de la pantalla (bajo la cabecera fija)
- **THEN** la página sube sola, más rápido cuanto más cerca del borde, hasta que puede soltarlo en S; lo mismo hacia abajo

#### Scenario: Mover a F
- **WHEN** el dueño abre "Mover a…" en un disco de E
- **THEN** el menú ofrece F, y elegirlo lo pasa al final de F

### Requirement: Página pública de una tier list
`/users/<usuario>/cards/<id>` SHALL mostrar una tier list con sus siete niveles, vacíos incluidos, sus etiquetas y sus discos enlazados, según su
audiencia, sin sesión si es pública. La bandeja SHALL NOT mostrarse a nadie más que al dueño en su editor. Una tier list que el visitante no puede
ver, oculta por moderación o de una cuenta desactivada SHALL responder `404`.

#### Scenario: Tier list pública sin sesión
- **WHEN** un visitante sin sesión abre una tier list pública
- **THEN** ve los siete niveles con sus discos y el botón Compartir, y no ve la bandeja

#### Scenario: Tier list privada
- **WHEN** otra persona abre la tier list privada de alguien
- **THEN** la respuesta es `404`

### Requirement: Notas de una tier list
Una tier list SHALL nacer con las notas apagadas. Encendidas, la página SHALL mostrar a quien pueda verla la nota vigente de cada disco, discreta,
como una insignia chica sobre su carátula (tocar el disco lleva a su página, así que la nota no puede depender de tocarlo), y la imagen SHALL
llevarla; un disco sin valorar SHALL ir sin nota. Apagadas, ni la página ni la imagen SHALL
mostrar ninguna nota.

#### Scenario: Notas apagadas
- **WHEN** un anónimo abre una tier list pública con las notas apagadas
- **THEN** no ve ninguna nota, ni en la página ni en la imagen

#### Scenario: Notas encendidas
- **WHEN** el dueño enciende las notas y un disco de S está valorado con 96
- **THEN** quien pueda ver la tier list ve 96 sobre ese disco

### Requirement: Tier list entre las Láminas
Una tier list SHALL listarse en Mis juegos (`/me/games`) junto a las Láminas Top N, con su tipo a la vista, y SHALL quedar fuera de las superficies de listas
como ellas. Una tier list nueva con al menos un disco en un nivel SHALL entrar al feed con la entrada de las Láminas, con su audiencia y sus
exclusiones. Su exportación, su moderación y el borrado con la cuenta SHALL seguir las reglas de las Láminas.

#### Scenario: Mis listas
- **WHEN** una persona con una tier list abre `/me/lists`
- **THEN** la tier list no aparece

#### Scenario: Feed
- **WHEN** una persona hace pública una tier list con discos en niveles
- **THEN** sus seguidores ven la entrada de la Lámina en el feed

#### Scenario: Solo bandeja
- **WHEN** una tier list pública tiene todos sus discos en la bandeja
- **THEN** no entra al feed

### Requirement: Tier list de discos o canciones
Una persona con sesión SHALL poder crear una tier list de discos, de canciones, de artistas, de músicos de un instrumento o
personalizada, con título, siete niveles en orden fijo (S, A, B, C, D, E y F) y una bandeja "Sin escuchar / sin valorar". Una
tier list SHALL tener un solo tipo de ítem. Cada ítem SHALL estar en un nivel o en la bandeja, sin repetidos, con un orden dentro
de cada uno. Una tier list SHALL tener como máximo 50 ítems, contando la bandeja.

#### Scenario: Disco repetido
- **WHEN** una persona intenta agregar un disco que ya está en su tier list
- **THEN** la tier list no cambia

#### Scenario: Tier list de canciones
- **WHEN** una persona crea una tier list de canciones desde un disco
- **THEN** la tier list guarda canciones y la imagen usa la carátula de su disco

#### Scenario: Tipo equivocado
- **WHEN** una persona intenta agregar una canción a una tier list de discos
- **THEN** la API responde `400` con `VALIDATION_ERROR`

#### Scenario: Nivel fuera de rango
- **WHEN** se intenta guardar un ítem con nivel 7
- **THEN** la base lo rechaza con su `CHECK`

#### Scenario: Artista en una tier list de discos
- **WHEN** una persona intenta agregar un artista a una tier list de discos
- **THEN** la API responde `400` con `VALIDATION_ERROR`

### Requirement: Ubicación por la nota del dueño
Todo ítem que entra a una tier list, desde cualquier fuente o a mano, SHALL caer en el nivel del tramo de la nota vigente de su dueño (la nota detallada
si existe; si no, el tramo de sus estrellas); sin nota, en la bandeja. Dentro de un nivel SHALL conservar el orden de la fuente. El servidor SHALL leer
la nota; nunca SHALL tomarla del pedido.

#### Scenario: Lista con valorados y sin valorar
- **WHEN** una persona arma una tier list desde una lista propia con un disco valorado en 88 y otro sin valorar
- **THEN** el primero queda en A y el segundo en la bandeja

### Requirement: Las canciones de un disco
Al crear una tier list de canciones desde un disco, el sistema SHALL tomar las pistas de su edición representativa en orden, sin repetir una grabación,
hasta 50, y ubicarlas por la nota del dueño. Un disco sin pistas SHALL responder `400` con `VALIDATION_ERROR`. La tier list SHALL nacer privada.

#### Scenario: Disco valorado a medias
- **WHEN** una persona valoró dos de las ocho canciones de un disco y arma su tier list
- **THEN** esas dos quedan en el nivel de su nota y las otras seis en la bandeja, en el orden del disco

#### Scenario: Grabación repetida
- **WHEN** un disco trae la misma grabación en dos medios
- **THEN** la tier list la tiene una sola vez

### Requirement: Armar desde tus valoraciones o una lista
Al crear una tier list, una persona SHALL poder elegir como fuente sus valoraciones, con los filtros del Top N (año o década, año de escucha, género,
artista), o una lista propia del mismo tipo. La vista previa SHALL mostrar hasta 50 candidatos con su nota, todos elegidos, y permitir quitar alguno. La
tier list SHALL nacer privada con lo elegido, ubicado por la nota del dueño. Un objetivo que no existe o de otro tipo SHALL responder `400` con
`VALIDATION_ERROR`.

#### Scenario: Canciones de un artista
- **WHEN** una persona elige sus valoraciones de canciones con el filtro de un artista
- **THEN** la vista previa muestra sus canciones valoradas de ese artista y la tier list las reparte por nota

#### Scenario: Quitar de la vista previa
- **WHEN** una persona quita dos candidatos antes de armarla
- **THEN** la tier list no los incluye

#### Scenario: Más de 30 candidatos
- **WHEN** una persona tiene 45 discos valorados de los noventa
- **THEN** la vista previa de la tier list muestra los 45

### Requirement: Agregar a mano
El editor de una tier list SHALL permitir buscar y agregar un disco o una canción, según su tipo. Lo agregado SHALL caer al final del nivel de la nota
del dueño, o de la bandeja si no tiene, y SHALL anunciarse dónde quedó. Pasar de 50 SHALL responder `400` con `VALIDATION_ERROR` sin agregar nada.

#### Scenario: Agregar un disco valorado
- **WHEN** el dueño agrega un disco que valoró con 4 estrellas
- **THEN** el disco queda al final de B y se anuncia que quedó en B

#### Scenario: Tier list llena
- **WHEN** el dueño intenta agregar un ítem a una tier list con 50
- **THEN** la respuesta es `400` con `VALIDATION_ERROR` y la tier list no cambia

### Requirement: Arma la tuya desde una tier list ajena
La página pública de una tier list SHALL ofrecer a quien no es su dueño armar la suya. La nueva SHALL arrancar con los mismos ítems que esa tier list
tiene en sus niveles, en su orden, ubicados por la nota de quien la arma (sin nota, en la bandeja), y SHALL NOT heredar sus notas, su bandeja ni su
audiencia: nace privada. El servidor SHALL volver a leer la tier list ajena con las reglas de su página pública; si no se puede ver, es propia o no es
una tier list, SHALL responder `404` con `LAMINA_NOT_FOUND`.

#### Scenario: Mismos discos, otra nota
- **WHEN** Ana pone un disco en S y Beto, que lo valoró con 72, arma la suya desde la de Ana
- **THEN** en la de Beto ese disco queda en B, y la de Ana no cambia

#### Scenario: Sin heredar la bandeja
- **WHEN** la tier list de Ana tiene tres discos en su bandeja
- **THEN** la de Beto no los incluye

#### Scenario: Tier list que no se puede ver
- **WHEN** Beto intenta armar la suya desde una tier list privada de Ana o de alguien que lo bloqueó
- **THEN** la respuesta es `404` con `LAMINA_NOT_FOUND` y no se crea nada

### Requirement: Etiquetas a elección
Si la tier list ajena tiene etiquetas distintas de S a F, el formulario SHALL ofrecer copiarlas, apagado por defecto. Sin copiarlas, la nueva SHALL nacer
con S a F. Copiadas, SHALL ser de quien la arma: cambiarlas en una no cambia la otra.

#### Scenario: Copiar etiquetas
- **WHEN** Ana nombró su primer nivel "Obra maestra" y Beto marca "Usar sus etiquetas"
- **THEN** la tier list de Beto nace con "Obra maestra" en el primer nivel

#### Scenario: Sin etiquetas propias
- **WHEN** la tier list de Ana usa S a F
- **THEN** el formulario no ofrece copiarlas

### Requirement: Formulario inspirado en una tier list
`/me/cards?desde=<id>` de una tier list que la persona puede ver SHALL abrir el formulario de tier list con la fuente "Como la de @usuario" elegida, su
tipo, su título como sugerencia y cuántos ítems trae, sin mostrar sus ítems, notas ni bandeja. Si no se puede ver o es propia, el formulario SHALL quedar
como siempre, sin revelar nada.

#### Scenario: Desde una tier list pública
- **WHEN** Beto abre `/me/cards?desde=<id>` de una tier list pública de Ana con 12 discos en niveles
- **THEN** ve la fuente "Como la de @ana" con 12 discos y el título de Ana como sugerencia

### Requirement: Registro dirigido desde una tier list
Sin sesión, "Arma la tuya" en una tier list SHALL llevar a registrarse o entrar con la intención de Lámina (`lamina=<uuid>`) y, después, al formulario
inspirado en esa tier list.

#### Scenario: Registro desde una tier list
- **WHEN** alguien sin cuenta toca "Arma la tuya" en una tier list pública y se registra
- **THEN** llega a `/me/cards?desde=<id>` con el formulario de tier list inspirado en ella

### Requirement: Tier list desde tu discografía
En su propia discografía de un artista, su dueño SHALL tener "Armar tier list", que la crea en un toque desde esa discografía, con el título "Tier list de
{artista}", y lo lleva al editor. Quien mira la discografía de otra persona SHALL NOT ver ese botón.

#### Scenario: Un toque
- **WHEN** el dueño toca "Armar tier list" en su discografía de Black Sabbath
- **THEN** se crea su tier list de Black Sabbath, privada, y llega a su editor

#### Scenario: Discografía ajena
- **WHEN** una seguidora abre la discografía de Ana
- **THEN** no ve "Armar tier list", sino el "Arma la tuya" de discografía

### Requirement: Tier lists guardadas con seis niveles
Las tier lists creadas con seis niveles SHALL pasar a siete agregando al final un nivel F vacío con la etiqueta «F».
Ningún ítem SHALL cambiar de nivel ni de orden: lo que estaba en E (antes 1–40) SHALL quedar en E (ahora 21–40),
aunque su nota caiga en 1–20. Las etiquetas propias de los seis primeros niveles SHALL conservarse.

#### Scenario: Tier list con E
- **WHEN** una tier list guardada antes del cambio tiene en E un disco valorado con 15
- **THEN** después del cambio tiene siete niveles, el disco sigue en E y F está vacío con la etiqueta «F»

#### Scenario: Etiquetas propias
- **WHEN** una tier list guardada usaba "Obra maestra" en el primer nivel
- **THEN** conserva esa etiqueta y suma «F» como séptima

### Requirement: Títulos en la imagen de una tier list
Una tier list SHALL tener la opción «Títulos en la imagen», guardada en la tier list y apagada al nacer, que el dueño
cambia desde su editor. Encendida, la imagen para compartir y la vista previa del enlace SHALL llevar el título de cada
elemento con imagen en una franja oscura sobre la parte de abajo de la imagen, sin achicarla: el título de un disco o una
canción, el nombre de un artista o un músico, y en un elemento propio su texto para la imagen o, si no tiene, su nombre.
Con fichas de menos de 56 px la franja SHALL omitirse. Una ficha sin imagen ya muestra su título y SHALL NOT llevar
franja. Apagada, la imagen SHALL mostrar solo las imágenes.

#### Scenario: Títulos encendidos
- **WHEN** el dueño enciende «Títulos en la imagen» y comparte su tier list
- **THEN** cada carátula de la imagen lleva el título de su disco en una franja abajo

#### Scenario: Títulos apagados
- **WHEN** una tier list tiene la opción apagada
- **THEN** la imagen muestra solo las carátulas, como hasta ahora

#### Scenario: Ficha chica
- **WHEN** la tier list tiene tantos discos que las fichas de la imagen quedan de menos de 56 px
- **THEN** las fichas van sin franja

#### Scenario: Artistas con títulos
- **WHEN** una tier list de artistas tiene los títulos encendidos
- **THEN** la foto de cada artista lleva su nombre en la franja

### Requirement: Nombre al pasar el cursor
En la página pública de una tier list, en su editor y en el tier de la comunidad del artista, pasar el cursor por un
disco o canción, o enfocarlo con el teclado, SHALL mostrar de inmediato una etiqueta con su título y su artista (en el
tier de la comunidad, solo el título). La etiqueta SHALL ser decorativa: el nombre SHALL seguir en la etiqueta accesible
del enlace o del ítem.

#### Scenario: Pasar el cursor
- **WHEN** una persona pasa el cursor por la carátula de Appetite for Destruction en una tier list
- **THEN** ve encima «Appetite for Destruction» y «Guns N' Roses» sin esperar

#### Scenario: Teclado
- **WHEN** una persona llega con Tab a un disco de la tier list
- **THEN** ve la misma etiqueta mientras tiene el foco

### Requirement: Tier list de artistas
Una tier list de artistas SHALL tener artistas del catálogo como elementos y SHALL poder prellenarse eligiéndolos a mano, con
los integrantes de una banda o con los artistas que sigue el dueño (los 50 más recientes). Cada artista SHALL ubicarse en el
nivel que corresponde a la nota de artista del dueño, con las mismas bandas que los discos; sin nota, SHALL ir a la bandeja.
La imagen de cada artista SHALL ser su foto, o la carátula que lo representa si no tiene foto.

#### Scenario: Desde los integrantes de una banda
- **WHEN** una persona crea una tier list de artistas con los integrantes de Mötley Crüe
- **THEN** la tier list trae a cada integrante, ubicado según la nota que les dio, y los que no tienen nota en la bandeja

#### Scenario: Desde los artistas que sigo
- **WHEN** una persona que sigue 12 artistas crea una tier list desde sus seguidos
- **THEN** la tier list trae esos 12 artistas

#### Scenario: Banda sin integrantes cargados
- **WHEN** una persona elige una banda que aún no tiene integrantes en el catálogo
- **THEN** la tier list se crea vacía y el editor ofrece añadir artistas a mano

### Requirement: Tier list de músicos
Una tier list de músicos SHALL tener un instrumento, elegido al crearla, y solo personas como elementos. SHALL poder prellenarse
eligiéndolos a mano, con los integrantes de una banda que tocan ese instrumento o con las sugerencias de músicos de ese
instrumento. La nota de artista SHALL NOT ubicar a los músicos (todos empiezan en la bandeja) ni SHALL mostrarse. Bajo cada
músico SHALL verse hasta dos bandas donde toca el instrumento.

#### Scenario: Bajistas de una banda
- **WHEN** una persona crea una tier list de bajistas con los integrantes de Metallica
- **THEN** la tier list trae solo a quienes tocaron el bajo en Metallica, todos en la bandeja

#### Scenario: Sin notas
- **WHEN** el dueño tiene una nota de artista para un músico de su tier list de bateristas
- **THEN** la tier list no muestra esa nota ni la usa para ubicarlo

#### Scenario: Instrumento inválido
- **WHEN** se intenta crear una tier list de músicos con un instrumento que no existe
- **THEN** la API responde `400` con `VALIDATION_ERROR`

### Requirement: Arma la tuya con los tipos nuevos
«Arma la tuya» desde una tier list de artistas o de músicos SHALL copiar sus elementos y el instrumento. Desde una tier list
personalizada SHALL copiar el nombre y el texto para la imagen de cada elemento visible, sin las imágenes, como elementos
nuevos de quien la arma. El estante de tier lists de un artista SHALL seguir mostrando solo tier lists de discos o canciones.

#### Scenario: Copiar una personalizada
- **WHEN** una persona arma la suya desde una tier list personalizada con imágenes
- **THEN** su copia tiene los mismos nombres y textos, como fichas de texto, y ella puede subir sus propias imágenes

#### Scenario: Copiar una de músicos
- **WHEN** una persona arma la suya desde una tier list de guitarristas
- **THEN** su copia es de guitarristas, con los mismos músicos en la bandeja

