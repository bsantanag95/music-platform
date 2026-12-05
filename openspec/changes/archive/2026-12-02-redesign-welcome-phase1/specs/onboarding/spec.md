## MODIFIED Requirements

### Requirement: El onboarding se muestra una sola vez

Cada usuario SHALL tener una marca `onboarded_at` (fecha, o nula si está pendiente). Al
**completar o saltar** el flujo de `/welcome`, el sistema SHALL fijar `onboarded_at`.
Mientras `onboarded_at` sea nula, la redirección posterior al alta SHALL llevar a
`/welcome`, salvo que la persona llegue con una intención de Lámina o de discografía (ver `top-laminas` y
`discography-laminas`): en ese caso SHALL ir a su destino y `onboarded_at` SHALL seguir nula, de modo que Inicio siga ofreciendo la
bienvenida. Solo el **alta** desvía a `/welcome`: un inicio de sesión posterior (formulario local o Google) SHALL llevar al destino habitual
aunque `onboarded_at` sea nula, e Inicio SHALL ofrecer retomar la bienvenida. Una vez fijada, `/welcome` SHALL redirigir a Inicio y el alta
ya no SHALL desviar hacia el onboarding. Los usuarios que ya existían cuando se introduce esta
capacidad SHALL considerarse onboardeados (no ven `/welcome`).

#### Scenario: Segunda visita a la bienvenida

- **WHEN** un usuario que ya completó o saltó el onboarding abre `/welcome`
- **THEN** es redirigido a Inicio, sin rehacer el flujo

#### Scenario: Redirección tras registrarse

- **WHEN** un usuario se registra (formulario local o Google) sin intención de Lámina y su `onboarded_at` es nula
- **THEN** aterriza en `/welcome`, no en Inicio

#### Scenario: Iniciar sesión con Google con la bienvenida pendiente

- **WHEN** un usuario que ya tenía cuenta, con `onboarded_at` nula, inicia sesión con Google sin intención de Lámina
- **THEN** aterriza en Inicio, no en `/welcome`, y la cabecera de Inicio le ofrece completar su perfil musical

#### Scenario: Registro desde una Lámina

- **WHEN** un usuario se registra con una intención de Lámina
- **THEN** aterriza en `/me/cards?desde=<id>`, su `onboarded_at` sigue nula e Inicio le ofrece la bienvenida

#### Scenario: Usuario preexistente

- **WHEN** un usuario creado antes de esta capacidad inicia sesión
- **THEN** no es enviado a `/welcome` en ningún momento

#### Scenario: Registro desde una discografía

- **WHEN** un usuario se registra con una intención de discografía
- **THEN** aterriza en su discografía de ese artista, en el modo para valorar, y su `onboarded_at` sigue nula

### Requirement: Cierre del onboarding

El onboarding SHALL cerrarse mediante una única operación `POST /api/me/onboarding` que
recibe los ids de álbum de la Puerta 1 (posiblemente vacíos), crea los favoritos de álbum que
falten y fija `onboarded_at`. Como la Puerta 1 crea los favoritos al elegirlos, en el cierre esa creación
SHALL actuar solo como red de seguridad para los que aún falten. La respuesta SHALL informar `onboardedAt`. La operación SHALL ser
idempotente: invocarla cuando el usuario ya está onboardeado SHALL responder `200` sin volver a
crear favoritos ni re-marcar. Tras un cierre exitoso, la interfaz SHALL mostrar el resumen del
onboarding antes de llevar al usuario a Inicio.

#### Scenario: Terminar el onboarding

- **WHEN** el usuario termina el flujo tras elegir álbumes
- **THEN** esos álbumes son favoritos de álbum, se fija `onboarded_at`, y el usuario ve el resumen
  desde el que puede ir a Inicio

#### Scenario: Llamada repetida

- **WHEN** el cliente reintenta `POST /api/me/onboarding` para un usuario ya onboardeado
- **THEN** la API responde `200` sin efectos adicionales

#### Scenario: Elección pendiente de crear

- **WHEN** el cierre recibe el id de un álbum elegido que todavía no es favorito
- **THEN** se crea ese favorito con la audiencia por defecto y el onboarding queda cerrado

### Requirement: Acceso pasivo al onboarding pendiente desde Inicio

Mientras el onboarding de un usuario esté pendiente (`onboarded_at` nula), Inicio SHALL
ofrecer un enlace a `/welcome` ("completá tu perfil musical"), diferenciado del bloque de
onboarding social (buscar gente / listas públicas), que se conserva. El enlace SHALL ofrecerse
tanto a una cuenta sin actividad como a una que ya registró escuchas u otra actividad. Una vez onboardeado,
el enlace SHALL desaparecer.

#### Scenario: Enlace visible mientras está pendiente

- **WHEN** un usuario con onboarding pendiente abre Inicio
- **THEN** ve un enlace a `/welcome`, además del bloque de onboarding social si no sigue a
  nadie

#### Scenario: Pendiente con actividad

- **WHEN** un usuario registra una escucha en el paso 3 de la bienvenida, sale a Inicio sin terminar y abre Inicio
- **THEN** la cabecera de Inicio le ofrece completar su perfil musical con un enlace a `/welcome`

#### Scenario: Enlace ausente tras onboardear

- **WHEN** un usuario que ya completó o saltó el onboarding abre Inicio
- **THEN** no ve el enlace a `/welcome`

### Requirement: Puerta 1 — los álbumes elegidos se guardan como favoritos

En la Puerta 1 (paso 1) el usuario SHALL buscar álbumes y seleccionar hasta **6** (la UI SHALL
sugerir entre 3 y 5). Cada álbum SHALL convertirse en un **favorito de álbum** del usuario **en el
momento de elegirlo**, no al cerrar el onboarding: el sistema SHALL crear el `favorite` de álbum
correspondiente (si no existe) con la audiencia que resuelve la regla de audiencia por defecto (la
preferencia del usuario o, sin ella, la del tipo favorito), la misma de un favorito creado después por
el usuario. Quitar un álbum de la selección SHALL borrar su favorito solo si lo creó la bienvenida; si
el álbum ya era favorito antes, SHALL salir de la selección sin borrar el favorito. Elegir el mismo
resultado varias veces seguidas SHALL crear un solo favorito, y un fallo al crearlo SHALL comunicarse
como error sin listar la elección. La Puerta 1 SHALL NOT fijar ni
ordenar los álbumes, y SHALL NOT crear ninguna valoración ("esto me representa" no es "5
estrellas") ni ninguna entrada de diario. Guardar con cero álbumes SHALL ser válido
(equivale a saltar la puerta). Intentar guardar más de 6, o un álbum inexistente, SHALL
responder `400` con código `VALIDATION_ERROR`. La búsqueda de la Puerta 1 SHALL
acotarse a álbumes de estudio, **tanto en las coincidencias locales como en la búsqueda completa**, y cada resultado SHALL mostrar su
artista y año, y su tipo cuando no sea de estudio, para distinguir álbumes homónimos.

#### Scenario: Elegir álbumes que te definen

- **WHEN** el usuario selecciona cuatro álbumes en la Puerta 1
- **THEN** esos cuatro son favoritos de álbum del usuario desde ese momento y aparecen en su sección Favoritos
  del perfil, sin valoración ni entrada de diario asociada

#### Scenario: Cerrar la pestaña sin terminar

- **WHEN** el usuario elige tres álbumes en la Puerta 1 y cierra la pestaña sin terminar el onboarding
- **THEN** los tres siguen siendo favoritos de álbum del usuario

#### Scenario: Quitar un álbum elegido

- **WHEN** el usuario quita de la selección un álbum que eligió en la Puerta 1
- **THEN** ese favorito se borra y el álbum vuelve a poder elegirse

#### Scenario: Quitar un favorito que ya existía

- **WHEN** el usuario elige en la Puerta 1 un álbum que ya era favorito suyo y luego lo quita de la selección
- **THEN** el álbum sale de la selección y sigue siendo favorito

#### Scenario: Saltar la Puerta 1

- **WHEN** el usuario termina el onboarding sin elegir ningún álbum
- **THEN** no se crea ningún favorito y el onboarding queda cerrado igual

#### Scenario: Exceder el máximo

- **WHEN** el usuario intenta guardar siete álbumes
- **THEN** la API responde `400` con código `VALIDATION_ERROR` y no se crea nada

#### Scenario: Distinguir álbumes homónimos

- **WHEN** la búsqueda devuelve dos álbumes con el mismo título y artista
- **THEN** cada fila muestra su año (y su tipo si no es de estudio) para poder distinguirlos

#### Scenario: Solo álbumes de estudio también en lo local

- **WHEN** el usuario escribe el nombre de un artista con recopilaciones en la base local
- **THEN** las coincidencias locales no incluyen esas recopilaciones ni sus sencillos

#### Scenario: Seguir eligiendo tras elegir uno

- **WHEN** el usuario elige un álbum de la lista de resultados
- **THEN** el texto de búsqueda se limpia y el foco vuelve al campo de búsqueda

#### Scenario: Audiencia de los favoritos sembrados

- **WHEN** un usuario sin audiencia por defecto elige álbumes en la Puerta 1
- **THEN** sus favoritos nacen con audiencia pública, la misma que un favorito creado después desde el catálogo

#### Scenario: Audiencia por defecto del usuario

- **WHEN** un usuario con audiencia por defecto «privado» elige álbumes en la Puerta 1
- **THEN** sus favoritos nacen privados

### Requirement: Los buscadores del onboarding comparten el motor del diálogo Añadir

Los buscadores de las dos puertas SHALL buscar con el mismo motor que el selector del diálogo «Añadir»: coincidencias locales primero y búsqueda completa después, cancelando la solicitud anterior al cambiar el texto o el tipo. Un filtro de categoría del buscador SHALL aplicarse a ambas fases. Un fallo de búsqueda SHALL comunicarse como error y SHALL NOT mostrarse como «Sin resultados». El estado de la búsqueda («Buscando…», sin resultados, error) SHALL anunciarse a los lectores de pantalla. Tras seguir, guardar o registrar un resultado, el campo SHALL vaciarse solo si su texto no cambió mientras se completaba la acción.

#### Scenario: Fallo de búsqueda

- **WHEN** la búsqueda falla en cualquiera de las dos puertas
- **THEN** el usuario ve un mensaje de error de búsqueda, no «Sin resultados»

#### Scenario: Cambiar el texto cancela la búsqueda anterior

- **WHEN** el usuario sigue escribiendo mientras una búsqueda completa está en curso
- **THEN** la solicitud anterior se aborta y solo cuenta el resultado de la consulta vigente

#### Scenario: Escribir mientras se guarda

- **WHEN** el usuario elige un artista para seguirlo y, antes de que el seguimiento se confirme, escribe otra búsqueda
- **THEN** al confirmarse el seguimiento, el campo conserva lo que escribió y sus resultados

### Requirement: Ruta de bienvenida con onboarding guiado

El sistema SHALL exponer una ruta `/[locale]/welcome` que presente el onboarding como **cuatro pasos** con un indicador de progreso («Paso N de 4»): (1) «Álbumes que te definen» (identidad), (2) «Artistas que quieres seguir», (3) «¿Qué estás escuchando ahora?» (presente) y (4) «Para escuchar después» (Pendientes). Un solo paso SHALL estar visible a la vez; el usuario SHALL poder avanzar, retroceder y saltar cualquier paso, y lo elegido en un paso SHALL conservarse al ir y volver y al recargar la pestaña (el paso actual, los álbumes elegidos, los artistas seguidos, las escuchas registradas y lo guardado en Pendientes, por persona). Al recargar, el flujo SHALL NOT mostrar un paso distinto del guardado mientras lee lo conservado: hasta entonces SHALL mostrar un marcador de posición. Lo conservado SHALL descartarse al cerrar el onboarding. Ningún paso SHALL ser obligatorio. La ruta SHALL requerir sesión: un visitante sin sesión SHALL ser redirigido al login.

#### Scenario: Usuario nuevo abre la bienvenida

- **WHEN** un usuario autenticado que no completó el onboarding abre `/welcome`
- **THEN** ve el paso 1 de 4 con su indicador de progreso, un botón para avanzar y la opción de saltar

#### Scenario: Visitante sin sesión

- **WHEN** una persona sin sesión abre `/welcome`
- **THEN** es redirigida al login

#### Scenario: Volver a un paso anterior

- **WHEN** el usuario elige dos álbumes en el paso 1, avanza al paso 2 y vuelve al paso 1
- **THEN** los dos álbumes siguen elegidos

#### Scenario: Saltar un paso

- **WHEN** el usuario toca «Saltar este paso» en el paso 2 sin haber seguido a nadie
- **THEN** pasa al paso 3 sin seguir a ningún artista

#### Scenario: Recargar la pestaña

- **WHEN** el usuario elige un álbum, sigue a un artista, registra una escucha, guarda un disco en Pendientes, llega al paso 4 y recarga la pestaña
- **THEN** vuelve al paso 4, el álbum sigue elegido, el artista figura como seguido, la escucha figura como registrada (con su acción Deshacer) y el disco figura en Pendientes (con su acción Quitar), sin poder repetir ninguna de esas acciones

#### Scenario: Sin salto de paso al recargar

- **WHEN** el usuario está en el paso 4 y recarga la pestaña
- **THEN** no ve el paso 1 en ningún momento: ve un marcador de posición y después el paso 4

#### Scenario: Otra cuenta en la misma pestaña

- **WHEN** otra persona inicia sesión en la misma pestaña y abre `/welcome`
- **THEN** empieza de cero, sin la selección de la persona anterior

### Requirement: Paso de Pendientes

En el paso 4 el usuario SHALL poder buscar álbumes o artistas (un tipo por búsqueda) y, al elegir uno, el sistema SHALL guardarlo en sus Pendientes con el flujo existente de Want to Listen. Lo guardado SHALL salir de los resultados y mostrarse aparte con una acción «Quitar». Elegir el mismo resultado varias veces seguidas SHALL guardarlo una sola vez, y guardar SHALL NOT quitar un objetivo que ya estaba en Pendientes. Un álbum elegido en el paso 1 SHALL mostrarse en los resultados como ya favorito, sin acción para guardarlo. El paso SHALL decir que Pendientes es una lista propia, SHALL NOT exigir una cantidad mínima ni máxima y SHALL NOT cerrar el onboarding.

#### Scenario: Guardar un disco para después

- **WHEN** el usuario elige un álbum en el paso 4
- **THEN** el álbum queda en sus Pendientes, se lista como guardado y deja de aparecer en los resultados

#### Scenario: Quitar de Pendientes

- **WHEN** el usuario toca «Quitar» en un elemento guardado desde el paso 4
- **THEN** el elemento sale de sus Pendientes y vuelve a poder elegirse

#### Scenario: Objetivo que ya estaba en Pendientes

- **WHEN** el usuario elige un objetivo que ya estaba en sus Pendientes
- **THEN** sigue en sus Pendientes y se lista como guardado

#### Scenario: Álbum elegido como favorito

- **WHEN** el usuario eligió In Rainbows en el paso 1 y lo busca en el paso 4
- **THEN** el resultado indica que ya es favorito y no ofrece guardarlo en Pendientes

## ADDED Requirements

### Requirement: Foco del teclado en la bienvenida

El foco del teclado SHALL NOT quedar en el cuerpo de la página tras una acción del flujo. Tras elegir, seguir, registrar o guardar un
resultado, el foco SHALL volver al campo de búsqueda de ese paso. Al alcanzar el máximo de álbumes, el campo desaparece y el foco SHALL ir al
aviso del máximo; al quitar un álbum desde el máximo, el foco SHALL volver al campo. Al cambiar de paso, el foco SHALL ir al título del paso
nuevo.

#### Scenario: Registrar una escucha con teclado

- **WHEN** el usuario registra una escucha en el paso 3 con el teclado
- **THEN** el foco vuelve al campo de búsqueda del paso 3

#### Scenario: Llegar al máximo de álbumes

- **WHEN** el usuario elige el sexto álbum
- **THEN** el foco pasa al aviso de que llegó al máximo

#### Scenario: Quitar desde el máximo

- **WHEN** el usuario tiene seis álbumes y quita uno
- **THEN** el campo de búsqueda reaparece y recibe el foco

#### Scenario: Cambiar de paso

- **WHEN** el usuario avanza del paso 1 al paso 2
- **THEN** el foco está en el título del paso 2
