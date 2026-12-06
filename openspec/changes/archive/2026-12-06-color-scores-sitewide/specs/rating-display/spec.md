## MODIFIED Requirements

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

## ADDED Requirements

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
notas; el valor ya elegido sí va en su ficha. Las medias de la comunidad SHALL seguir mostrándose con estrellas, sin convertirse a un puntaje 1–100 ni
colorearse.

#### Scenario: Aviso de guardado
- **WHEN** una persona guarda 4,5 estrellas con puntaje 86 desde las acciones rápidas
- **THEN** el aviso dice «★ 86/100 · Título» en texto, sin ficha de color

#### Scenario: Selector del puntaje
- **WHEN** una persona abre el diálogo del puntaje
- **THEN** el deslizador y sus botones van sin color y el valor elegido se muestra en su ficha, que cambia de color al
  pasar de un nivel a otro

#### Scenario: Media de la comunidad
- **WHEN** la cabecera de un álbum muestra la media de la comunidad
- **THEN** la muestra con estrellas, sin ficha ni color por valor

## REMOVED Requirements

### Requirement: La nota no se codifica con color
**Reason**: la persona decidió (2026-12-06) que todo puntaje 1–100 se muestre con el color de su nivel en toda la
plataforma, salvo excepciones explícitas; la regla de «tono neutro fuera de la biblioteca» deja de valer.
**Migration**: lo reemplazan «El puntaje se colorea por su nivel» (la ficha de nivel y las estrellas en ámbar) y
«Dónde el puntaje no lleva color» (texto corrido, etiquetas accesibles, selectores y medias de la comunidad).
