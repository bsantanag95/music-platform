# game-creation-forms Specification

## Purpose
Alta de los juegos (cuadro, torneo en vivo y liga): un marco común con los campos y la vista previa de lo que se va a crear, las explicaciones en un «?» junto a cada etiqueta, y la elección de participantes con foto o carátula y sugerencias propias. Lo que falta y quién verá el juego se lee siempre, sin abrir la ayuda.
## Requirements
### Requirement: Ayuda junto al campo
En las altas de cuadro, torneo en vivo y liga, las explicaciones de un campo SHALL estar en un botón «?» visible junto a su etiqueta y MUST NOT ocupar
texto fijo entre los campos. La ayuda SHALL abrirse con clic, toque o teclado, y también al pasar el puntero, y SHALL cerrarse con Escape o al tocar fuera. El
botón SHALL decir de qué campo es la ayuda y tener una zona de toque de al menos 44 px. Un dato sin el que no se puede crear MUST NOT estar solo en la ayuda.

#### Scenario: Con el teclado
- **WHEN** alguien lleva el foco al «?» de «Formato» y presiona Intro
- **THEN** se muestra y se anuncia la explicación, y con Escape se cierra y el foco queda en el «?»

#### Scenario: En el borde de la pantalla
- **WHEN** se abre una ayuda a 390 px de ancho
- **THEN** el texto se ve entero, sin desplazamiento horizontal

### Requirement: Vista previa de lo que se crea
Las tres altas SHALL mostrar, desde que se abren, una vista de lo que se está armando que SHALL actualizarse con cada elección sin enviar el formulario: en un
cuadro o torneo en vivo, los cruces de cada ronda; en grupos, los grupos; en una liga, la tabla de cada división. Los cruces, pases directos, grupos y
zonas SHALL coincidir con los que resultan al crear con los mismos datos. Desde 960 px SHALL verse junto a los campos; por debajo, después de ellos.

#### Scenario: Pases directos
- **WHEN** hay 6 participantes elegidos en un cuadro de eliminación
- **THEN** la vista muestra un cuadro de 8 con las siembras 1 y 2 en «pasa directo»

#### Scenario: Cambiar a grupos
- **WHEN** hay 8 participantes y alguien elige «Grupos»
- **THEN** la vista muestra dos grupos de 4 con los participantes que les tocarán

#### Scenario: Igual a lo creado
- **WHEN** alguien crea el cuadro que está viendo
- **THEN** la primera ronda del cuadro creado tiene los mismos cruces que la vista previa

### Requirement: Estado y botón de crear
Cada alta SHALL decir en una frase qué falta o cómo queda, y SHALL anunciar sus cambios. El botón de crear MUST NOT quedar deshabilitado por datos faltantes: al
usarlo con algo pendiente SHALL llevar el foco al campo pendiente y SHALL NOT enviar nada. Mientras se envía SHALL evitar un segundo envío. Si el
servidor rechaza el alta, el motivo SHALL verse junto al botón y lo elegido SHALL conservarse.

#### Scenario: Faltan participantes
- **WHEN** alguien con 2 participantes elegidos toca «Crear cuadro»
- **THEN** la frase dice «Faltan 2 participantes», el foco va al buscador y no se crea nada

#### Scenario: Rechazo del servidor
- **WHEN** al publicar una liga el servidor responde que ya hay 3 en curso
- **THEN** se ve ese motivo y los participantes siguen elegidos

### Requirement: Consecuencias a la vista
Junto al botón SHALL verse siempre, fuera de la ayuda, quién puede ver lo que se crea y, si corresponde, que no se puede editar después o que empieza al crearlo.

#### Scenario: Torneo en vivo
- **WHEN** alguien está por publicar un torneo en vivo
- **THEN** lee que es público y que no se edita después sin abrir ninguna ayuda

### Requirement: Elegir participantes
Las tres altas SHALL usar el mismo selector: buscador, resultados con foto o carátula (o iniciales) y los datos que distinguen a los de igual
nombre, y la lista de elegidos, que se pueden quitar. Con el buscador vacío SHALL sugerir hasta 6 participantes del tipo elegido entre los que la persona valoró o marcó
como favoritos, sin los ya elegidos; sin ninguno, la fila SHALL NOT mostrarse. Agregar SHALL dejar el foco en el buscador. Pedir imágenes y sugerencias MUST NOT salir a
un proveedor externo ni hacerse una vez por fila. Los créditos de las fotos SHALL estar disponibles en la misma pantalla.

#### Scenario: Nombres iguales
- **WHEN** la búsqueda trae dos artistas con el mismo nombre
- **THEN** cada resultado muestra su foto o sus iniciales y el dato que los distingue

#### Scenario: Imágenes que no llegan
- **WHEN** falla el pedido de las imágenes
- **THEN** los resultados se ven con iniciales y se pueden elegir

#### Scenario: Persona sin actividad
- **WHEN** alguien sin valoraciones ni favoritos abre el alta
- **THEN** ve el buscador sin una fila de sugerencias vacía

### Requirement: Ordenar a los participantes
Donde el orden elegido es la siembra (torneo en vivo y cuadro de músicos), la lista SHALL numerarse y SHALL poder reordenarse con botones y arrastrando, sin
quitar a nadie. La vista previa SHALL reflejar el nuevo orden y el cambio SHALL anunciarse. Donde el orden no influye, la lista SHALL NOT numerarse.

#### Scenario: Subir un puesto
- **WHEN** alguien usa «Subir» en el tercero de un torneo en vivo
- **THEN** queda segundo, los cruces se rearman y se anuncia su nuevo puesto

### Requirement: Nombre propuesto
Cada alta SHALL proponer un nombre según lo elegido, editable. Mientras la persona no lo cambie SHALL acompañar a sus elecciones; después MUST NOT pisarse. Un
nombre vacío SHALL contar como dato pendiente.

#### Scenario: Discos de un artista
- **WHEN** alguien elige la discografía de Mötley Crüe
- **THEN** el nombre propuesto incluye «Mötley Crüe»

#### Scenario: Nombre ya editado
- **WHEN** alguien escribió «Mi final» y cambia el formato
- **THEN** el nombre sigue siendo «Mi final»

### Requirement: Un mismo esquema en las tres altas
Las altas de cuadro, torneo en vivo y liga SHALL compartir ancho, título, ruta de regreso a Torneos y orden: qué se enfrenta, quiénes y opciones. A 390 px MUST NOT haber
desplazamiento horizontal de la página ni controles superpuestos, en español ni en inglés.

#### Scenario: Liga en el teléfono
- **WHEN** se abre `/es/leagues/new` a 390 px
- **THEN** ningún control se sale de la pantalla

