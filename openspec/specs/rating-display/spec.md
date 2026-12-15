# rating-display Specification

## Purpose
Cómo se representa la nota de un usuario en toda la plataforma: siempre con estrellas ámbar (fila de cinco o forma compacta `★ 4,5`), con una sola etiqueta accesible, con el puntaje 1–100 coloreado por su nivel (`score-levels`) salvo excepciones explícitas, y en qué superficies se muestra el puntaje detallado `86/100` en lugar del número de estrellas — entre ellas el feed de actividad desde `expand-feed-coverage`.
## Requirements
### Requirement: La nota de un usuario se representa con estrellas
La valoración de un usuario sobre un álbum, canción o artista (escala de ½ a 5 en pasos de ½)
SHALL representarse siempre con estrellas, en todas las superficies de la plataforma: panel
"Tu relación", tracklist, feed de actividad, valoraciones destacadas y reseñas del perfil,
índice y artículo de reseña, comentarios populares, marcas de la discografía y compositor de
reseñas. Ninguna superficie SHALL usar otro símbolo (barras, medidores, puntos, chips
numéricos) para las estrellas. El puntaje detallado 1–100, donde se muestra, SHALL ir en una ficha
coloreada por su nivel (`score-levels`) —en «Mis valoraciones», la insignia de la biblioteca— y
SHALL acompañar a las estrellas de la misma entrada, nunca reemplazarlas.

#### Scenario: La misma nota se ve igual en superficies distintas
- **WHEN** un usuario valora un álbum con 4,5 estrellas
- **THEN** ese 4,5 se muestra con estrellas en el panel del álbum, en el feed de quienes lo
  siguen, en sus valoraciones destacadas y en su reseña, sin que ninguna lo dibuje con otro
  símbolo

#### Scenario: Ninguna superficie usa un medidor de barras para la nota
- **WHEN** se inspeccionan las superficies que muestran la nota de un usuario
- **THEN** ninguna renderiza una escalera de barras ni un medidor equivalente para esa nota

#### Scenario: Insignia del puntaje en la biblioteca propia
- **WHEN** una persona ve en «Mis valoraciones» un álbum con 4,5 estrellas y puntaje 86
- **THEN** la entrada muestra la insignia `86` con el color de su nivel y, en la misma entrada, la fila de cinco
  estrellas

#### Scenario: Puntaje en su ficha fuera de la biblioteca
- **WHEN** el panel "Tu relación" de un álbum muestra una valoración de 4,5 estrellas con puntaje 86
- **THEN** muestra la fila de estrellas en ámbar y, al lado, la ficha `86/100` en el color del nivel Alto

### Requirement: Dos formas de la estrella
La representación SHALL tener dos formas: la **fila** de cinco estrellas dibujadas (llenas,
medias o vacías) para las superficies donde la nota es protagonista, y la **forma compacta**
`★ 4,5` (una estrella y el número) para las superficies densas donde no cabe una fila
(marca sobre la carátula de la discografía, fila compacta del feed, comentarios populares).
La media estrella SHALL dibujarse como media estrella en la fila, no como el carácter `½`.
La forma compacta SHALL llevar siempre la estrella: NUNCA un número suelto. En la corrida
plegada del feed, cuando la valoración tiene puntaje detallado, la forma compacta SHALL mostrar
`★ 86/100` en lugar de `★ 4,5`; en el resto de las formas compactas el puntaje no se muestra. El número SHALL
formatearse con la convención del idioma (coma decimal en español), en ambas formas. El
relleno SHALL ser el único uso de ámbar de la representación; las estrellas vacías SHALL
ser un contorno neutro.

#### Scenario: Media estrella en la fila
- **WHEN** se muestra una nota de 3,5 estrellas como fila
- **THEN** se dibujan tres estrellas llenas, una media y una vacía

#### Scenario: Forma compacta
- **WHEN** se muestra una nota de 4 estrellas sobre la carátula de un disco en la discografía
- **THEN** se muestra `★ 4` como una sola estrella con el número, sin fila de cinco

#### Scenario: Forma compacta en una corrida plegada del feed
- **WHEN** el feed pliega 3 o más valoraciones de un mismo autor en una fila
- **THEN** cada valor se muestra como `★ 4,5` (estrella y número con coma), no como `(4.5)`

#### Scenario: Forma compacta con puntaje en la corrida plegada del feed
- **WHEN** el feed pliega 3 valoraciones de un mismo autor y una tiene puntaje 86
- **THEN** esa valoración se muestra como `★ 86/100` y las demás como `★ 4,5`

### Requirement: Accesibilidad de la nota
Cada nota mostrada SHALL exponer su valor a tecnologías de apoyo como una sola imagen con
una etiqueta legible que incluya el valor en estrellas (y el puntaje detallado únicamente en las
superficies que lo muestran); los glifos individuales SHALL ser decorativos. La representación visual NO SHALL ser la única
señal del valor en las superficies donde ya se muestra el número.

#### Scenario: Lectura de pantalla de una nota
- **WHEN** un lector de pantalla llega a una nota de 4,5 estrellas
- **THEN** anuncia una única etiqueta con "4,5 estrellas" y no anuncia cada estrella por
  separado

### Requirement: Formato del número y dónde se muestra el puntaje detallado
El puntaje detallado (1–100) SHALL ser secundario a las estrellas, salvo en la biblioteca propia «Mis
valoraciones», donde, cuando existe, SHALL ser el dato principal de la entrada y las estrellas lo acompañan. SHALL
mostrarse como `86/100` (en la insignia de «Mis valoraciones», `86` con `/100` debajo). Cuando una superficie lo
muestra y existe, SHALL mostrarse en lugar del número de estrellas (`4,5`), junto a la fila de estrellas, y nunca
ambos; sin puntaje (o en una superficie que no lo muestra) SHALL mostrarse el número de estrellas. El puntaje SHALL
mostrarse solo en: el panel "Tu relación" del álbum y de la canción, la reseña propia, las
valoraciones destacadas del perfil, la página de relación y la imagen de una valoración compartida, la biblioteca propia "Mis valoraciones", el feed de actividad
(la fila de una entrada, la fila fusionada de opinión y, como `★ 86/100`, la corrida plegada;
también el rastro propio de Inicio, que comparte esa presentación), la actividad de la comunidad
(bloque de Inicio y sección "Recientes" de `/activity`, como `★ 86/100`), la valoración del
autor en "Comentarios populares" de Inicio (`★ 86/100`) y, sin mostrarse,
como desempate del orden "Tú" de la discografía; el tooltip y el texto accesible de la nota
propia en la columna "Tú" de la discografía SHALL incluirlo (`Tu nota: 4,5 · 86/100`). NO SHALL mostrarse en las reseñas del perfil, en la tracklist, en las
marcas visibles de la discografía ni en ninguna otra forma compacta `★ 4,5`, que nunca lleva puntaje salvo en la corrida plegada
del feed, en la actividad de la comunidad y en "Comentarios populares". El
formato antiguo `4,5 · 87` NO SHALL usarse en ninguna superficie.

#### Scenario: Destacada con puntaje
- **WHEN** el perfil de una persona muestra una valoración destacada de 4,5 estrellas con
  puntaje 86
- **THEN** la tarjeta muestra la fila de estrellas y `86/100`, sin `4,5`

#### Scenario: Destacada sin puntaje
- **WHEN** la valoración destacada es de 4,5 estrellas sin puntaje detallado
- **THEN** la tarjeta muestra la fila de estrellas y `4,5`

#### Scenario: Superficie que no muestra el puntaje
- **WHEN** las reseñas del perfil muestran una valoración con puntaje detallado
- **THEN** muestran la fila de estrellas con `4,5` y su etiqueta accesible no incluye el
  puntaje

#### Scenario: Mis valoraciones muestra el puntaje
- **WHEN** una persona abre su biblioteca "Mis valoraciones" y tiene un álbum valorado con 4,5
  estrellas y puntaje 86
- **THEN** la entrada muestra la fila de estrellas y el puntaje 86, sin `4,5`

#### Scenario: El puntaje es lo principal en Mis valoraciones
- **WHEN** esa misma entrada se ve en el modo Muro o en el modo Lista de "Mis valoraciones"
- **THEN** el puntaje 86 es la cifra más grande de la entrada y la fila de estrellas la acompaña, más pequeña

#### Scenario: Puntaje solo en el tooltip de la discografía
- **WHEN** una persona valoró un disco con 4,5 estrellas y puntaje 86 y mira la columna "Tú"
  de la discografía de su artista
- **THEN** lo visible es `★ 4,5` y el tooltip y el texto accesible dicen `Tu nota: 4,5 · 86/100`

#### Scenario: El feed muestra el puntaje
- **WHEN** el feed muestra una valoración de 4,5 estrellas con puntaje 86
- **THEN** la fila muestra la fila de estrellas y `86/100`, sin `4,5`, y su etiqueta accesible
  incluye el puntaje

#### Scenario: Valoración compartida
- **WHEN** la página de relación muestra una valoración marcada de 4,5 estrellas con puntaje 86
- **THEN** muestra la fila de estrellas y `86/100`, sin `4,5`

### Requirement: Selección de estrellas con un solo control
Toda superficie donde el usuario elige o cambia sus estrellas SHALL usar el mismo control de
selección (cinco estrellas con media estrella por mitad), con navegación por teclado y
etiquetas accesibles por valor. NO SHALL ofrecerse una fila de botones numéricos como
alternativa.

#### Scenario: Elegir estrellas en el panel y en la reseña
- **WHEN** un usuario elige estrellas en el panel "Tu relación" y luego al escribir una
  reseña
- **THEN** ambos usan el mismo control de cinco estrellas con media estrella

### Requirement: El puntaje se colorea por su nivel
Toda superficie que muestra el puntaje detallado 1–100 SHALL mostrarlo en una ficha con el fondo y el tono de número
de su nivel (`score-levels`): `86` con `/100` dentro de la misma ficha. Es la misma pieza en todas las superficies que
lo muestran fuera de «Mis valoraciones» —panel "Tu relación" del álbum y de la canción, botón de puntaje de las
acciones rápidas, diálogo del puntaje (el valor elegido), reseña propia, feed (fila, fila fusionada y corrida plegada,
donde la forma compacta es la estrella ámbar seguida de la ficha), rastro de Inicio, actividad de la comunidad,
"Comentarios populares", valoraciones destacadas, página de relación y página pública de una Lámina— y en la biblioteca
SHALL ser la Ficha de nivel. La ficha SHALL ser decorativa para tecnologías de apoyo: el valor lo anuncia la etiqueta
accesible de la nota, que no cambia. Las estrellas SHALL conservar el ámbar y no colorearse por valor. Una valoración
sin puntaje SHALL mostrarse sin color fuera de la biblioteca propia.

#### Scenario: Notas distintas, colores distintos
- **WHEN** el feed muestra una valoración con puntaje 20 y otra con 95
- **THEN** la de 20 va en la ficha roja profunda de Muy bajo y la de 95 en la verde intensa de Muy alto, y las
  estrellas de ambas siguen en ámbar

#### Scenario: Forma compacta con puntaje
- **WHEN** una corrida plegada del feed incluye una valoración con puntaje 72
- **THEN** se muestra la estrella ámbar seguida de la ficha `72/100` en el color de Medio alto

#### Scenario: Sin puntaje
- **WHEN** el feed muestra una valoración de 4 estrellas sin puntaje
- **THEN** se muestra la fila de estrellas y `4`, sin ficha ni color por valor

#### Scenario: Niveles en Mis valoraciones
- **WHEN** «Mis valoraciones» muestra una valoración de 53 y otra de 96
- **THEN** la de 53 lleva el color del nivel Medio bajo y la de 96 el de Muy alto, y las estrellas de ambas siguen
  en ámbar

#### Scenario: Lectura de pantalla
- **WHEN** un lector de pantalla llega a una valoración del feed con 4,5 estrellas y puntaje 86
- **THEN** anuncia una única etiqueta con las estrellas y el puntaje, y no anuncia la ficha por separado

### Requirement: Dónde el puntaje no lleva color
El puntaje SHALL mostrarse sin color por nivel en: el texto corrido (avisos de guardado, tooltips, notificaciones y
frases dentro de un párrafo, como el de la columna "Tú" de la discografía), las etiquetas accesibles y el texto
alternativo, y los controles para elegir un puntaje (el deslizador del diálogo y sus botones), que son opciones y no
notas; el valor ya elegido sí va en su ficha. La media de estrellas de la comunidad SHALL mostrarse con estrellas, sin ficha ni color; la nota de la comunidad en 1–100 va
en su propia insignia (`community-score-badge`), con el borde en el color de su nivel.

#### Scenario: Aviso de guardado
- **WHEN** una persona guarda 4,5 estrellas con puntaje 86 desde las acciones rápidas
- **THEN** el aviso dice «★ 86/100 · Título» en texto, sin ficha de color

#### Scenario: Selector del puntaje
- **WHEN** una persona abre el diálogo del puntaje
- **THEN** el deslizador y sus botones van sin color y el valor elegido se muestra en su ficha, que cambia de color al
  pasar de un nivel a otro

#### Scenario: Media de la comunidad
- **WHEN** la cabecera de un álbum muestra la media de estrellas de la comunidad
- **THEN** la muestra con estrellas, sin ficha ni color por valor; la nota 1–100 de la comunidad va aparte, en su insignia

