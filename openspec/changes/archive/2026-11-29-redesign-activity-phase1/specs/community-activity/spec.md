## ADDED Requirements

### Requirement: Cabecera de la página

`/activity` SHALL abrir con una cabecera de página: miga de pan, el título «Comunidad» («Community») y una frase de entrada que
describe la página y aclara que la actividad aparece en orden de llegada. La página SHALL usar el mismo marco ancho que Inicio y Explorar,
y el feed SHALL conservar su ancho de lectura.

Sin sesión, la cabecera SHALL incluir una acción principal «Crear cuenta» hacia `/auth/register` y una secundaria «Iniciar sesión» hacia
`/auth/login`, visibles sin desplazarse en un viewport de 390 × 812 px. Con sesión, la cabecera SHALL NOT mostrar esas acciones.

Sin sesión, la única sección («Recientes») SHALL NOT mostrar un segundo encabezado visible que repita el título de la página; SHALL
conservar un nombre accesible («Recientes»). Con sesión, las pestañas cumplen ese papel y no cambian.

#### Scenario: Invitación en la primera pantalla del teléfono

- **WHEN** una persona sin sesión abre `/es/activity` en un viewport de 390 × 812 px
- **THEN** ve «Crear cuenta» e «Iniciar sesión» en la cabecera de la página sin desplazarse

#### Scenario: Con sesión no hay invitación

- **WHEN** una persona con sesión abre `/activity`
- **THEN** la cabecera muestra título y frase de entrada, sin «Crear cuenta» ni «Iniciar sesión»

#### Scenario: Un solo título visible sin sesión

- **WHEN** una persona sin sesión abre `/activity` y hay actividad pública
- **THEN** el único encabezado visible de la página es «Comunidad» y la lista sigue expuesta a tecnologías de asistencia como la sección
  «Recientes»

#### Scenario: Marco alineado con la cabecera global

- **WHEN** se abre `/activity` en un viewport de 1440 px
- **THEN** el contenido usa el marco de 88rem de Inicio y Explorar, y la columna del feed no supera su ancho de lectura

## MODIFIED Requirements

### Requirement: Filtros por tipo en chips

Las pestañas "Recientes" y "Siguiendo" SHALL ofrecer, sobre la lista, una fila de chips de
filtro con "Todo" seleccionado por defecto. En Recientes: Todo, Reseñas, Comentarios y
Valoraciones. En Siguiendo, además: Escuchas y Listas. "Tú" SHALL NOT mostrar chips. Los chips
SHALL exponer su estado seleccionado a tecnologías de asistencia y, en móvil, SHALL poder
desplazarse en una sola fila sin desbordar la página.

En `/activity`, por debajo de 1024 px, la fila de chips SHALL quedar fija bajo la cabecera global mientras se recorre la lista de su
panel, y cuando la fila desborda y no se llegó a su final, su borde derecho SHALL desvanecerse para indicar que hay más chips. Este
comportamiento SHALL NOT aplicarse a los chips de `/me/feed`.

#### Scenario: Elegir un filtro

- **WHEN** en Recientes una persona toca "Comentarios"
- **THEN** la lista muestra solo comentarios y el chip queda marcado como seleccionado

#### Scenario: Volver a todo

- **WHEN** con un filtro activo la persona toca "Todo"
- **THEN** la lista vuelve a mostrar todos los tipos de esa pestaña y `kind` sale de la URL

#### Scenario: Chips a mano en el teléfono

- **WHEN** en un viewport de 390 px una persona baja por la lista de Recientes
- **THEN** la fila de chips sigue visible justo debajo de la cabecera global hasta que termina la lista

#### Scenario: Pista de que hay más chips

- **WHEN** en un viewport de 375 px la fila de chips no entra completa
- **THEN** su borde derecho se desvanece y, al desplazarla hasta el final, el desvanecido desaparece
