# album-personal-panel Specification

## Purpose
Reunir en el panel "Tu relación" el estado del usuario con el álbum (escucha, valoración, colección, búsqueda, pendientes y listas) y sus acciones.
## Requirements
### Requirement: Panel "Tu relación"

La cabecera del álbum SHALL incluir un panel "Tu relación" que reúna todas las acciones
personales sobre el álbum: valoración propia (estrellas y puntaje detallado), reseña
propia, escuchas, favorito, Pendiente, colección, búsqueda y listas. La página SHALL NOT
mostrar estas acciones fuera del panel (salvo las acciones por pista de la tracklist).
La valoración propia SHALL editarse en el panel, no al pie de la página. Las filas del
panel SHALL rotularse sin el posesivo ("Nota", "Reseña", "Escuchas"): la pertenencia al
usuario la comunican el título del panel y el estado visual de cada fila.

#### Scenario: Acciones reunidas

- **WHEN** un usuario autenticado abre un álbum
- **THEN** todas las acciones personales sobre el álbum están en el panel y no hay una
  columna de botones aparte

#### Scenario: Valorar desde el panel

- **WHEN** un usuario elige 4½ estrellas en el panel
- **THEN** se guarda su valoración y el panel muestra el nuevo valor sin recargar la
  página

### Requirement: Estado en lugar de botones

Para cada señal en la que el usuario ya interactuó, el panel SHALL mostrar el estado
(no solo una acción): la valoración vigente con las estrellas llenas; "Escrita" y "Editar"
si ya tiene reseña; la cantidad de escuchas y la fecha de la última; favorito y Pendiente
activos; "Lo tienes" con el formato; "En tu búsqueda"; "En N de tus listas". Cada línea de
estado SHALL seguir siendo accionable (registrar otra escucha, editar, quitar, añadir a
otra lista). La acción de registrar escucha SHALL tener la misma etiqueta con o sin
escuchas previas.

#### Scenario: Usuario con escuchas y colección

- **WHEN** un usuario tiene 3 escuchas del álbum (la última el 12 de septiembre) y una
  copia en vinilo
- **THEN** el panel muestra la fila "Escuchas" con "3 · última 12 sep" y la acción
  "+ Registrar", y "Lo tienes · Vinilo"

#### Scenario: Usuario con reseña

- **WHEN** un usuario ya reseñó el álbum
- **THEN** la fila "Reseña" muestra "Escrita" y ofrece "Editar" en lugar de "Escribir
  reseña"

### Requirement: Estados del panel

El panel SHALL tener dos estados con sesión: **sin interacción** — todas las filas visibles con sus acciones mínimas (estrellas
vacías, escribir reseña, registrar escucha, Favorito y Pendiente inactivos, agregar a la colección y abrir el selector de listas); y
**con interacción** — el estado de cada señal según el requisito anterior. Sin sesión, la página SHALL NOT mostrar el panel: en su
lugar, la portada SHALL mostrar los botones «Valorar este disco» y «Lo quiero escuchar», que llevan al inicio de sesión, sin frase
explicativa debajo y sin controles que simulen poder valorar. El panel SHALL NOT esconder filas detrás de un menú `···` ni de una acción
"Más acciones".

#### Scenario: Visitante anónimo

- **WHEN** una persona sin sesión abre un álbum
- **THEN** la portada muestra «Valorar este disco» y «Lo quiero escuchar», sin la frase, sin el panel ni ningún control de escritura

#### Scenario: Primera visita autenticada

- **WHEN** un usuario autenticado abre un álbum con el que nunca interactuó
- **THEN** el panel muestra todas las filas, incluidas colección y listas, sin ningún
  menú `···` ni "Más acciones"

### Requirement: Nombres de las señales de intención

El panel SHALL rotular la señal want-to-listen como **"Pendiente"** y la wishlist física
como **"En tu búsqueda"**, de modo que ninguna de las dos use el verbo "querer" y no
puedan confundirse entre sí.

#### Scenario: Ambas señales activas

- **WHEN** un usuario tiene el álbum en Pendiente y también en su búsqueda física
- **THEN** el panel muestra "Pendiente" en la zona de escucha y "En tu búsqueda" en la zona
  de colección

### Requirement: Panel en móvil

En viewport móvil el panel SHALL mostrarse después de la ficha y la comunidad de la portada y antes de las pestañas, con las mismas
filas que en escritorio, en una sola columna y sin desbordamiento horizontal. Las estrellas y los conmutadores SHALL tener un área
táctil de al menos 40 px de alto.

#### Scenario: Panel compacto

- **WHEN** un usuario autenticado abre un álbum en móvil
- **THEN** ve nota, reseña, escuchas, Favorito, Pendiente, colección y listas sin abrir
  ningún menú, y puede valorar tocando las estrellas

### Requirement: Valoración en línea

La fila "Nota" SHALL mostrar cinco estrellas interactivas que admiten medias estrellas
(de ½ a 5). Elegir un valor SHALL guardarlo de inmediato, sin botón "Guardar", y mostrar
el nuevo valor sin recargar la página; si el guardado falla, SHALL restaurarse el valor
anterior y mostrarse un error. Antes de elegir, la previsualización SHALL seguir al puntero.
El control SHALL ser un grupo de opciones accesible por teclado (flechas para cambiar de
½ en ½) con el valor anunciado a lectores de pantalla.

#### Scenario: Media estrella con el puntero

- **WHEN** un usuario hace clic en la mitad izquierda de la cuarta estrella
- **THEN** se guarda una valoración de 3½ y las estrellas lo muestran

#### Scenario: Teclado

- **WHEN** un usuario enfoca las estrellas con 3 elegidas y pulsa la flecha derecha
- **THEN** la valoración pasa a 3½ y se guarda

#### Scenario: Error al guardar

- **WHEN** el guardado de una nueva valoración falla
- **THEN** las estrellas vuelven al valor anterior y el panel muestra el error

### Requirement: Cambio de estrellas con puntaje detallado

Cada valor de estrellas tiene su propio tramo de puntaje detallado, así que al cambiar las
estrellas el puntaje vigente deja de ser coherente. En ese caso el panel SHALL guardar la
valoración sin puntaje detallado y SHALL avisar de forma accesible qué puntaje se quitó,
y SHALL mostrar las cifras de la banda nueva para afinar otra vez.

#### Scenario: Puntaje incoherente

- **WHEN** un usuario con 5★ · 98 elige 3★
- **THEN** se guarda 3★ sin puntaje detallado, el panel avisa que se quitó el 98 y ofrece las cifras 71 a 80

### Requirement: Registro de escucha con confirmación

La acción "+ Registrar" de la fila "Escuchas" SHALL registrar una escucha, actualizar la
cantidad y la fecha de la última, y mostrar una confirmación visible ("Escucha
registrada") con una acción "Agregar detalles" que abre el formulario de esa entrada
(contexto, reacción, nota y audiencia). El formulario SHALL NOT abrirse sin que el usuario
lo pida.

#### Scenario: Registrar sin detalles

- **WHEN** un usuario con 2 escuchas pulsa "+ Registrar"
- **THEN** la fila muestra "3 · última" con la fecha de hoy, aparece "Escucha registrada"
  con "Agregar detalles" y no se abre ningún formulario

#### Scenario: Agregar detalles

- **WHEN** tras registrar el usuario pulsa "Agregar detalles"
- **THEN** se abre el formulario de la entrada recién registrada

### Requirement: Favorito y Pendiente como conmutadores

Favorito y Pendiente SHALL mostrarse como dos botones conmutadores contiguos, cada uno con
ícono y texto siempre visibles (corazón para Favorito, marcador para Pendiente; contorno
cuando está inactivo y relleno en ámbar cuando está activo), con `aria-pressed` reflejando
el estado. Pulsar el botón SHALL alternar la señal. El panel SHALL NOT mostrar acciones
"Agregar" ni "Quitar" para estas señales.

#### Scenario: Marcar Pendiente

- **WHEN** un usuario pulsa el botón Pendiente inactivo
- **THEN** el álbum queda en Pendiente, el marcador se rellena y el botón queda con
  `aria-pressed="true"`

#### Scenario: Registrar una escucha retira Pendiente

- **WHEN** un usuario con el álbum en Pendiente registra una escucha
- **THEN** el botón Pendiente pasa a inactivo

### Requirement: Listas desde el panel

La fila de listas SHALL mostrar "En N de tus listas", donde N cuenta las listas y Caminos
propios que el usuario gestiona a mano y que contienen el álbum, y una única acción que
abre el selector de listas (capability `album-list-picker`). El panel SHALL NOT ofrecer una
acción "Ver en listas" que muestre listas de la comunidad; esas listas se alcanzan desde el
bloque de comunidad. Al cerrar el selector, N SHALL reflejar los cambios hechos.

#### Scenario: Conteo actualizado

- **WHEN** un usuario con el álbum en 2 listas lo agrega a un Camino desde el selector y lo
  cierra
- **THEN** la fila muestra "En 3 de tus listas"

#### Scenario: Sin acción de listas de la comunidad

- **WHEN** un usuario autenticado mira la fila de listas
- **THEN** no hay ninguna acción "Ver en listas" en el panel

### Requirement: El panel refleja la valoración creada fuera de él
El panel "Tu relación" SHALL mostrar la valoración vigente del usuario también cuando esta
cambia por una acción ajena al panel durante la sesión, sin recargar la página: en
particular, publicar desde el compositor de reseñas una reseña que crea la valoración.
Mientras una valoración hecha desde el panel está guardándose, el panel NO SHALL reemplazar
su valor por uno que llegue del servidor. La actualización NO SHALL descartar el aviso de
puntaje descartado ni cerrar un diálogo abierto del panel.

#### Scenario: Reseñar con estrellas actualiza el panel
- **WHEN** un usuario sin valoración publica una reseña con 4 estrellas desde la pestaña
  Reseñas, sin recargar la página
- **THEN** el panel "Tu relación" muestra 4 estrellas y la señal de reseña escrita

#### Scenario: Valorar en el panel mientras llega un valor del servidor
- **WHEN** un usuario cambia sus estrellas en el panel y, mientras se guarda, llega del
  servidor la valoración anterior
- **THEN** el panel conserva el valor que el usuario eligió y, al terminar de guardar,
  muestra el valor guardado

#### Scenario: El aviso de puntaje descartado sobrevive a la actualización
- **WHEN** un usuario con 5★ · 95 elige 3★ en el panel y la página se refresca con el valor
  guardado
- **THEN** el panel muestra 3★ y mantiene el aviso de que se quitó el 95

### Requirement: Disposición del panel como la del artista

El panel "Tu relación" del álbum SHALL seguir la disposición del panel del artista:
Favorito y Pendiente como conmutadores en la parte superior; después la Nota con sus
estrellas en línea; y filas para Reseña, Escuchas, Colección, Listas y Géneros, cada una
con su etiqueta y su acción en la primera línea y su estado debajo, atenuado cuando dice
que no hay nada ("Sin reseña", "Sin escuchas", "No está en tu colección", "En ninguna de
tus listas"). Las acciones de texto de las filas SHALL mostrarse en gris; el ámbar queda
para los conmutadores activos y las estrellas.

#### Scenario: Primera visita autenticada

- **WHEN** un usuario autenticado abre un álbum con el que nunca interactuó
- **THEN** ve Favorito y Pendiente arriba, y las filas Listas con "En ninguna de tus
  listas" y la acción "Elegir listas" en la línea de la etiqueta

#### Scenario: Escuchas registradas

- **WHEN** un usuario tiene 3 escuchas del álbum, la última el 12 de septiembre
- **THEN** la fila Escuchas muestra la acción "+ Registrar" junto a la etiqueta y debajo
  "3 · última 12 sep"

### Requirement: Puntaje detallado a la vista

La fila de la nota SHALL mostrar siempre, junto a las estrellas, una casilla «/100» con el puntaje vigente sobre el
color de su nivel, o vacía («––») si no hay. Escribir un entero de 1 a 100 y confirmar con Enter o al salir de la
casilla SHALL guardar solo el puntaje; las estrellas SHALL ser las de su banda. Escape SHALL descartar lo escrito.
Una entrada vacía, no entera o fuera de 1–100 SHALL descartarse sin guardar. Con estrellas y sin puntaje, el panel
SHALL mostrar debajo las cifras de la banda de esas estrellas, y elegir una SHALL guardarla de inmediato. Si el
guardado falla, SHALL restaurarse el valor anterior y mostrarse un error. Con valoración, el panel SHALL ofrecer
destacarla o quitarla de destacadas y borrarla. El panel SHALL ofrecer la tabla de bandas desde un botón «?».

#### Scenario: Escribir el puntaje sin estrellas

- **WHEN** una persona sin valoración escribe 93 en la casilla y pulsa Enter
- **THEN** se guarda, las estrellas muestran 4½ y la casilla muestra 93

#### Scenario: Elegir de la banda

- **WHEN** una persona marca 4★
- **THEN** aparecen las cifras 86 a 90, y al elegir 88 la casilla muestra 88 y la tira se oculta

#### Scenario: Entrada inválida

- **WHEN** una persona con 88 escribe 140 y sale de la casilla
- **THEN** no se guarda nada y la casilla vuelve a 88

