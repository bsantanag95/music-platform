## MODIFIED Requirements

### Requirement: La nota de un usuario se representa con estrellas
La valoración de un usuario sobre un álbum, canción o artista (escala de ½ a 5 en pasos de ½)
SHALL representarse siempre con estrellas, en todas las superficies de la plataforma: panel
"Tu relación", tracklist, feed de actividad, valoraciones destacadas y reseñas del perfil,
índice y artículo de reseña, comentarios populares, marcas de la discografía y compositor de
reseñas. Ninguna superficie SHALL usar otro símbolo (barras, medidores, puntos, chips
numéricos) para ese dato. Única excepción: en la biblioteca propia «Mis valoraciones» el puntaje
detallado SHALL poder mostrarse además como una insignia numérica coloreada por su nivel
(`score-levels`), siempre junto a la fila de estrellas de la misma entrada.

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
- **WHEN** esa misma entrada se ve en el modo Gráfico de "Mis valoraciones"
- **THEN** el puntaje 86 es la cifra más grande de la entrada y la fila de estrellas va en la leyenda, más pequeña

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

### Requirement: La nota no se codifica con color
Ninguna superficie SHALL colorear la nota ni su puntaje según su valor (semáforo, gradiente
o escala). El número SHALL usar un tono neutro con peso tipográfico; el relleno de las
estrellas conserva el ámbar y es el único uso de ámbar de la representación. Única excepción:
la biblioteca propia «Mis valoraciones» SHALL colorear el puntaje (y, sin puntaje, el borde de la
marca para afinar) con la escala de niveles de `score-levels`; esa paleta no forma parte de la
representación con estrellas, que sigue igual en esa página.

#### Scenario: Notas distintas, mismo tratamiento
- **WHEN** se muestran dos valoraciones, una de 20/100 y otra de 95/100, fuera de «Mis valoraciones»
- **THEN** ambas usan el mismo tono de número, sin color distinto por valor

#### Scenario: Niveles en Mis valoraciones
- **WHEN** «Mis valoraciones» muestra una valoración de 53 y otra de 96
- **THEN** la de 53 lleva el color del nivel Medio bajo y la de 96 el de Muy alto, y las estrellas de ambas siguen
  en ámbar
