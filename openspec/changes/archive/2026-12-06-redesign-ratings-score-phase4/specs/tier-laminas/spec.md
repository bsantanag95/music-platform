## ADDED Requirements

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

## MODIFIED Requirements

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
61–70 en C, 41–60 en D, 21–40 en E y 1–20 en F. Los discos sin valorar SHALL ir a la bandeja. Con más de 50 discos, SHALL entrar primero los
valorados. La tier list SHALL nacer privada. Un artista sin discos principales SHALL responder `400` con `VALIDATION_ERROR`.

#### Scenario: Discografía valorada a medias
- **WHEN** una persona valoró un disco con 95, otro con 4★ y no valoró un tercero, y crea la tier list de ese artista
- **THEN** el primero queda en S, el segundo en B y el tercero en la bandeja, y la tier list es privada

#### Scenario: Secciones extra
- **WHEN** el artista tiene discos en vivo y recopilaciones
- **THEN** no entran en la tier list

#### Scenario: Notas bajas
- **WHEN** una persona valoró un disco con 35 y otro con 1★
- **THEN** el primero queda en E y el segundo en F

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

### Requirement: Tier list de discos o canciones
Una persona con sesión SHALL poder crear una tier list de discos o de canciones, con título, siete niveles en orden fijo (S, A, B, C, D, E y F) y
una bandeja "Sin escuchar / sin valorar". Una tier list SHALL tener un solo tipo de ítem. Cada ítem SHALL estar en un nivel o en la bandeja, sin
repetidos, con un orden dentro de cada uno. Una tier list SHALL tener como máximo 50 ítems, contando la bandeja.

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

### Requirement: Etiquetas a elección
Si la tier list ajena tiene etiquetas distintas de S a F, el formulario SHALL ofrecer copiarlas, apagado por defecto. Sin copiarlas, la nueva SHALL nacer
con S a F. Copiadas, SHALL ser de quien la arma: cambiarlas en una no cambia la otra.

#### Scenario: Copiar etiquetas
- **WHEN** Ana nombró su primer nivel "Obra maestra" y Beto marca "Usar sus etiquetas"
- **THEN** la tier list de Beto nace con "Obra maestra" en el primer nivel

#### Scenario: Sin etiquetas propias
- **WHEN** la tier list de Ana usa S a F
- **THEN** el formulario no ofrece copiarlas
