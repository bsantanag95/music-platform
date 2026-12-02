# onboarding Specification

## Purpose

Define el **onboarding guiado** de `/[locale]/welcome` (cambios `add-two-door-onboarding`, Fase 1 de
`redefine-content-hierarchy`, y `redesign-welcome-flow`): una superficie que se muestra **una sola vez**
por usuario, en **tres pasos** salteables con indicador de progreso — **Puerta 1** "álbumes que te definen"
(que se guardan como favoritos de álbum del usuario, sin fijarlos ni ordenarlos, sin rating ni entrada de
diario, IQ5), **paso de artistas** (seguir artistas) y **Puerta 2** "qué estás escuchando ahora" (que crea
una entrada de diario, sin favorito ni rating) — con aviso de audiencia y un resumen final. La marca
`app_user.onboarded_at` controla la redirección post-alta y el enlace pasivo de Inicio; una vez fijada,
`/welcome` redirige a Inicio. Distinto del bloque de onboarding social de Inicio.
## Requirements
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

### Requirement: Puerta 2 — registrar lo que estás escuchando

En la Puerta 2 el usuario SHALL buscar un álbum o una canción y, al elegirlo, el sistema
SHALL crear una **entrada de diario** (escucha) con el flujo existente: contexto inferido,
audiencia por defecto, sin exigir impresión ni reacción. La Puerta 2 SHALL NOT crear un
favorito ni una valoración. El usuario SHALL poder registrar varias escuchas. La Puerta 2
por sí sola SHALL NOT cerrar el onboarding. Al buscar canciones, la lista SHALL ofrecer
todas las canciones registrables que devuelve la búsqueda, no solo la primera. Lo ya
registrado SHALL salir de los resultados y mostrarse aparte con una acción **Deshacer** que
borra esa entrada de diario; elegir el mismo resultado varias veces seguidas SHALL crear una
sola entrada.

#### Scenario: Registrar una escucha desde el onboarding

- **WHEN** el usuario elige un álbum en la Puerta 2
- **THEN** se crea una entrada de diario para ese álbum, sin favorito ni valoración, y el
  usuario puede registrar otra o pasar a la Puerta 1 o terminar

#### Scenario: La Puerta 2 no cierra el onboarding

- **WHEN** el usuario registra una escucha en la Puerta 2 y no hace nada más
- **THEN** el onboarding sigue abierto hasta que el usuario use el botón de terminar

#### Scenario: Elegir entre varias canciones

- **WHEN** el usuario busca una canción y la búsqueda devuelve varias canciones registrables
- **THEN** la lista las muestra todas, con su artista, y registra la que el usuario elige

#### Scenario: Clic repetido

- **WHEN** el usuario hace clic dos veces seguidas en el mismo resultado
- **THEN** se crea una sola entrada de diario y el resultado deja de aparecer en la lista

#### Scenario: Deshacer un registro

- **WHEN** el usuario toca Deshacer en una escucha registrada desde la Puerta 2
- **THEN** la entrada de diario se borra, el elemento sale de la lista de registrados y
  vuelve a poder elegirse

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

### Requirement: Aviso no bloqueante de verificación en la bienvenida

La ruta `/[locale]/welcome` SHALL mostrar, antes de los pasos, un aviso discreto cuando el email de la persona autenticada no esté verificado, presentado como una **franja de una línea** bajo la cabecera y no como una caja entre el título y los pasos. El aviso SHALL explicar que puede continuar usando la cuenta, SHALL ofrecer el reenvío existente con una acción secundaria y SHALL NOT impedir completar o saltar ningún paso ni empujar el primer campo de búsqueda fuera de la pantalla en móvil.

#### Scenario: Usuario nuevo sin verificar llega a bienvenida

- **WHEN** una persona autenticada con onboarding pendiente y email sin verificar llega a `/welcome`
- **THEN** ve el aviso de verificación antes del primer paso y puede interactuar con todos los pasos

#### Scenario: Usuario continúa sin verificar

- **WHEN** una persona sin verificar completa o salta el onboarding sin verificar el email
- **THEN** el onboarding termina con normalidad y la persona llega a Inicio

#### Scenario: Aviso en franja

- **WHEN** una persona sin verificar abre `/welcome`
- **THEN** el aviso ocupa una sola franja bajo la cabecera, con «Reenviar enlace», y el título de la bienvenida va después

### Requirement: Los buscadores del onboarding comparten el motor del diálogo Añadir

Los buscadores de las dos puertas SHALL buscar con el mismo motor que el selector del diálogo «Añadir»: coincidencias locales primero y búsqueda completa después, cancelando la solicitud anterior al cambiar el texto o el tipo. Un filtro de categoría del buscador SHALL aplicarse a ambas fases. Un fallo de búsqueda SHALL comunicarse como error y SHALL NOT mostrarse como «Sin resultados». El estado de la búsqueda («Buscando…», sin resultados, error) SHALL anunciarse a los lectores de pantalla. Tras seguir, guardar o registrar un resultado, el campo SHALL vaciarse solo si su texto no cambió mientras se completaba la acción. Cada buscador SHALL funcionar como **combobox**: las flechas arriba y abajo recorren los resultados (el activo se resalta y se anuncia), Enter ejecuta la acción del resultado activo y Escape vacía el campo; sin un resultado activo, Enter no hace nada. Cada canción cuyas apariciones ya conoce el catálogo propio SHALL mostrar el álbum donde aparece y su año (prefiriendo un álbum de estudio), con su carátula, para distinguir versiones; obtener ese contexto SHALL NOT sumar solicitudes a MusicBrainz.

#### Scenario: Fallo de búsqueda

- **WHEN** la búsqueda falla en cualquiera de las dos puertas
- **THEN** el usuario ve un mensaje de error de búsqueda, no «Sin resultados»

#### Scenario: Cambiar el texto cancela la búsqueda anterior

- **WHEN** el usuario sigue escribiendo mientras una búsqueda completa está en curso
- **THEN** la solicitud anterior se aborta y solo cuenta el resultado de la consulta vigente

#### Scenario: Escribir mientras se guarda

- **WHEN** el usuario elige un artista para seguirlo y, antes de que el seguimiento se confirme, escribe otra búsqueda
- **THEN** al confirmarse el seguimiento, el campo conserva lo que escribió y sus resultados

#### Scenario: Elegir con el teclado

- **WHEN** el usuario escribe «in rainbows» en el paso 1, pulsa flecha abajo y Enter
- **THEN** el primer resultado se añade a su estantería sin usar el ratón

#### Scenario: Escape vacía el campo

- **WHEN** el campo tiene texto y el usuario pulsa Escape
- **THEN** el campo queda vacío y vuelven las sugerencias del paso

#### Scenario: Canción con su álbum

- **WHEN** la búsqueda de canciones devuelve «Bohemian Rhapsody» de Queen y el catálogo ya sabe que aparece en A Night at the Opera
- **THEN** la fila muestra «de A Night at the Opera · 1975» y la carátula de ese álbum

### Requirement: Uso táctil del onboarding

Los controles de `/welcome` SHALL tener un área táctil de al menos 44 px de alto en móvil y los campos de texto SHALL usar 16 px en móvil para no provocar el zoom automático de iOS. Las carátulas decorativas de las listas de resultados SHALL ocultarse a las tecnologías de asistencia, y cada botón «Quitar», «Deshacer» o de acción de un resultado («Añadir», «Seguir», «Registrar», «Guardar») SHALL nombrar el elemento al que se refiere.

#### Scenario: Botones del flujo en móvil

- **WHEN** la bienvenida se muestra en un viewport de 375 px
- **THEN** «Terminar más tarde», el botón principal de la barra, los pasos del indicador, el conmutador Álbum/Canción, los botones de acción de los resultados, «Quitar» y «Deshacer» miden al menos 44 px de alto y los campos de búsqueda usan 16 px

### Requirement: Paso de artistas a seguir

En el paso 2 el usuario SHALL poder buscar artistas y, al elegir uno, el sistema SHALL seguirlo con el flujo existente de seguir artista. El artista seguido SHALL salir de los resultados y mostrarse aparte con una acción «Dejar de seguir». Elegir el mismo resultado varias veces seguidas SHALL seguirlo una sola vez. El paso SHALL NOT exigir una cantidad mínima ni máxima de artistas y SHALL NOT cerrar el onboarding.

#### Scenario: Seguir un artista desde el onboarding

- **WHEN** el usuario elige un artista en el paso 2
- **THEN** el usuario pasa a seguir a ese artista, el artista se lista como seguido y deja de aparecer en los resultados

#### Scenario: Dejar de seguir

- **WHEN** el usuario toca «Dejar de seguir» en un artista seguido desde el paso 2
- **THEN** el seguimiento se elimina y el artista vuelve a poder elegirse

#### Scenario: Fallo al seguir

- **WHEN** la solicitud de seguir un artista falla
- **THEN** el usuario ve un mensaje de error y el artista no se lista como seguido

### Requirement: Aviso de audiencia en el onboarding

Los pasos de álbumes y de escucha SHALL decir con quién se comparte lo que el usuario elige: la **audiencia efectiva** de un favorito nuevo y de una entrada de diario nueva del usuario (su audiencia por defecto, o la del tipo de contenido si no tiene), con un enlace a Privacidad y audiencia que no descarte lo elegido.

#### Scenario: Usuario sin preferencia de audiencia

- **WHEN** un usuario sin audiencia por defecto abre los pasos 1 y 3
- **THEN** el paso 1 indica que sus favoritos son públicos y el paso 3 indica que su diario es solo suyo

#### Scenario: Usuario con audiencia por defecto

- **WHEN** un usuario con audiencia por defecto «seguidores» abre los pasos 1 y 3
- **THEN** ambos avisos indican «tus seguidores»

### Requirement: Resumen al terminar el onboarding

Al cerrar el onboarding con éxito, el sistema SHALL mostrar un resumen de lo hecho en el flujo, en lugar de redirigir de inmediato a Inicio: la **estantería** (las carátulas de los álbumes elegidos, como decoración) y las cifras de lo hecho (favoritos, artistas seguidos, escuchas registradas, elementos en Pendientes; solo las mayores que cero). El resumen SHALL tener una **única acción principal**, «Ir a Inicio», y una secundaria, «Ver mi perfil», y SHALL presentar el resto de las salidas como enlaces en una lista «También puedes»: primero elegir sus géneros en el perfil y valorar un disco, siempre; después explorar cuando esté activo y buscar gente. El onboarding SHALL cerrarse con «Terminar» en el último paso; la bienvenida SHALL NOT ofrecer otro botón que lo cierre antes («Terminar más tarde» sale sin cerrarlo).

#### Scenario: Resumen con lo hecho

- **WHEN** el usuario eligió 3 álbumes, siguió a 2 artistas, registró 1 escucha y guardó 2 elementos en Pendientes, y termina
- **THEN** ve «Todo listo» con las 3 carátulas de su estantería y las cifras 3 favoritos, 2 artistas seguidos, 1 escucha y 2 en Pendientes

#### Scenario: Terminar sin haber hecho nada

- **WHEN** el usuario salta los cuatro pasos sin elegir, seguir, registrar ni guardar nada y toca «Terminar»
- **THEN** el onboarding queda cerrado y el resumen no muestra estantería ni cifras

#### Scenario: Terminar antes del último paso

- **WHEN** el usuario eligió dos álbumes en el paso 1 y, en el paso 2, sale con «Terminar más tarde»
- **THEN** los dos álbumes siguen siendo favoritos y el onboarding sigue pendiente: solo «Terminar» en el último paso lo cierra

#### Scenario: Sin cierre antes del último paso

- **WHEN** el usuario está en el paso 2
- **THEN** no ve «Saltar por ahora» ni «Terminar ahora»; puede avanzar, volver, ir a otro paso o salir con «Terminar más tarde»

#### Scenario: Sugerencias de lo que falta

- **WHEN** el usuario terminó, haya registrado escuchas o no
- **THEN** el resumen sugiere elegir sus géneros y valorar un disco

#### Scenario: Una sola acción principal

- **WHEN** se muestra el resumen
- **THEN** «Ir a Inicio» es el único botón principal, «Ver mi perfil» lleva a su perfil y las demás salidas son enlaces dentro de la lista «También puedes», con las sugerencias personales antes que Explorar y Buscar gente

### Requirement: Ruta de bienvenida con onboarding guiado

El sistema SHALL exponer una ruta `/[locale]/welcome` que presente el onboarding como **cuatro pasos** con un indicador de progreso («Paso N de 4»): (1) «Discos que te definen» (identidad), (2) «Artistas a seguir», (3) «Qué suena ahora» (presente) y (4) «Para después» (Pendientes). Un solo paso SHALL estar visible a la vez. El indicador SHALL ser **navegable**: cada paso SHALL poder abrirse desde él y SHALL mostrar cuánto se hizo en él. Una **barra de acciones fija** al pie SHALL ofrecer volver, el estado del paso y avanzar («Siguiente: <paso>», o «Saltar este paso» mientras el paso está vacío, o «Terminar» en el último). El usuario SHALL poder avanzar, retroceder y saltar cualquier paso, y lo elegido en un paso SHALL conservarse al ir y volver y al recargar la pestaña (el paso actual, los álbumes elegidos, los artistas seguidos, las escuchas registradas y lo guardado en Pendientes, por persona). Al recargar, el flujo SHALL NOT mostrar un paso distinto del guardado mientras lee lo conservado: hasta entonces SHALL mostrar un marcador de posición. Lo conservado SHALL descartarse al cerrar el onboarding. Ningún paso SHALL ser obligatorio. La ruta SHALL requerir sesión: un visitante sin sesión SHALL ser redirigido al login.

#### Scenario: Usuario nuevo abre la bienvenida

- **WHEN** un usuario autenticado que no completó el onboarding abre `/welcome`
- **THEN** ve el paso 1 de 4 con su indicador de progreso y la barra de acciones con «Saltar este paso»

#### Scenario: Visitante sin sesión

- **WHEN** una persona sin sesión abre `/welcome`
- **THEN** es redirigida al login

#### Scenario: Volver a un paso anterior

- **WHEN** el usuario elige dos álbumes en el paso 1, avanza al paso 2 y vuelve al paso 1
- **THEN** los dos álbumes siguen elegidos

#### Scenario: Saltar un paso

- **WHEN** el usuario toca «Saltar este paso» en el paso 2 sin haber seguido a nadie
- **THEN** pasa al paso 3 sin seguir a ningún artista

#### Scenario: Ir a un paso desde el indicador

- **WHEN** el usuario, en el paso 1, toca «Para después» en el indicador
- **THEN** se muestra el paso 4 y el foco va a su título

#### Scenario: Conteos en el indicador

- **WHEN** el usuario eligió 3 álbumes y siguió a 2 artistas
- **THEN** el indicador muestra «3 elegidos» en el paso 1 y «Sigues a 2» en el paso 2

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

### Requirement: La bienvenida se muestra con navegación reducida

La ruta `/[locale]/welcome` SHALL mostrarse como pantalla de foco: el Header SHALL reducirse al logo (enlazado a Inicio), a una salida **«Terminar más tarde»** que lleva a Inicio sin cerrar el onboarding y al selector de idioma, y el pie SHALL reducirse a la atribución de fuentes de datos y a los enlaces legales. «Terminar más tarde» SHALL ofrecerse solo mientras el onboarding siga abierto: una vez cerrado, en el resumen, el Header SHALL quedar en el logo y el selector de idioma. La bienvenida SHALL NOT mostrar el buscador, la navegación general, las acciones rápidas, el menú de usuario ni los grupos de navegación, cuenta, recursos y redes del pie.

#### Scenario: Navegación reducida

- **WHEN** una persona abre `/welcome`
- **THEN** el Header solo tiene el logo, «Terminar más tarde» y el selector de idioma, y el pie solo tiene la atribución de fuentes y los enlaces legales

#### Scenario: Salida a Inicio

- **WHEN** la persona toca el logo desde la bienvenida
- **THEN** va a Inicio, el onboarding sigue pendiente y Inicio ofrece el enlace para retomarlo

#### Scenario: Terminar más tarde

- **WHEN** la persona eligió dos álbumes y toca «Terminar más tarde»
- **THEN** va a Inicio, los dos álbumes siguen siendo favoritos, el onboarding sigue pendiente e Inicio ofrece retomarlo

#### Scenario: Sin «Terminar más tarde» en el resumen

- **WHEN** la persona toca «Terminar» en el último paso y ve el resumen «Todo listo»
- **THEN** el Header ya no ofrece «Terminar más tarde»: solo el logo y el selector de idioma

#### Scenario: Idioma

- **WHEN** la persona cambia de idioma desde el Header de la bienvenida
- **THEN** sigue en `/welcome` en el idioma elegido

#### Scenario: Al terminar, el sitio completo

- **WHEN** la persona cierra el onboarding y va a Inicio
- **THEN** el Header y el pie completos vuelven a mostrarse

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

### Requirement: Cada paso muestra lo construido junto a la tarea

Cada paso de la bienvenida SHALL presentar la tarea (búsqueda y resultados) junto a un **panel de lo construido** en ese paso: en el paso 1, «Tu estantería», con seis huecos que se llenan con la carátula de cada álbum elegido (cada uno con su acción «Quitar») y un medidor hacia la sugerencia de 3–5; en el paso 2, los artistas seguidos; en el 3, las escuchas registradas; en el 4, lo guardado en Pendientes, cada lista con su acción para deshacer y un estado vacío explícito. En pantallas angostas el panel SHALL mostrarse antes que la tarea.

#### Scenario: Estantería del paso 1

- **WHEN** el usuario eligió tres álbumes
- **THEN** el panel muestra tres huecos con carátula, tres huecos vacíos numerados y el medidor en 3 de 5

#### Scenario: Panel vacío

- **WHEN** el usuario abre el paso 2 sin seguir a nadie
- **THEN** el panel dice que aún no sigue a nadie

#### Scenario: Móvil

- **WHEN** la bienvenida se muestra a 375 px
- **THEN** el panel del paso aparece antes que el buscador

### Requirement: Sugerencias para empezar en el paso 1

Mientras el campo de búsqueda del paso 1 esté vacío, el paso SHALL ofrecer una cuadrícula de álbumes de estudio con carátula para elegir sin escribir: primero los mejor valorados de la comunidad y, si no alcanzan, una lista curada del sitio, solo con álbumes ya presentes en el catálogo propio. Obtenerlos SHALL NOT realizar solicitudes a MusicBrainz. Elegir uno SHALL equivaler a elegirlo desde los resultados (se crea el favorito en el momento). Si no hay ninguno disponible, el bloque SHALL omitirse.

#### Scenario: Elegir sin escribir

- **WHEN** el usuario abre el paso 1 y toca «Añadir» en una sugerencia
- **THEN** ese álbum es favorito suyo, aparece en su estantería y la sugerencia se marca como elegida

#### Scenario: Comunidad pequeña

- **WHEN** hay menos álbumes valorados por la comunidad que lugares en la cuadrícula
- **THEN** la cuadrícula se completa con la lista curada, sin repetir álbumes

#### Scenario: Al escribir

- **WHEN** el usuario escribe en el campo del paso 1
- **THEN** las sugerencias dejan su lugar a los resultados de la búsqueda

### Requirement: Acciones explícitas en los resultados

Cada resultado de los buscadores de la bienvenida SHALL mostrar su acción como un botón con verbo —«Añadir» (paso 1), «Seguir» (paso 2), «Registrar» (paso 3) y «Guardar» (paso 4)— y SHALL NOT escribir en la cuenta al tocar el resto de la fila. Mientras la acción está en curso, el botón SHALL indicarlo y SHALL NOT poder repetirse.

#### Scenario: Tocar el título no escribe

- **WHEN** el usuario toca el título de un resultado en el paso 3
- **THEN** no se registra ninguna escucha

#### Scenario: Registrar con el verbo

- **WHEN** el usuario toca «Registrar» en un resultado del paso 3
- **THEN** se crea la entrada de diario y el resultado pasa al panel «Hoy en tu diario»

### Requirement: Cada paso aprovecha lo hecho en los anteriores

Los pasos SHALL ofrecer, antes de que la persona escriba, lo que se deduce de los pasos anteriores: el paso 2 SHALL proponer los artistas principales de sus álbumes favoritos que aún no sigue («De tu estantería»), obtenidos solo de la base propia; el paso 3, con el tipo Álbum y el campo vacío, SHALL ofrecer registrar los álbumes de su estantería que no registró; y el paso 4, con el tipo Álbum y el campo vacío, SHALL ofrecer guardar las sugerencias «Para empezar» que no están en su estantería ni en Pendientes.

#### Scenario: Artistas de la estantería

- **WHEN** el usuario eligió In Rainbows y EL MAL QUERER en el paso 1 y abre el paso 2
- **THEN** ve a Radiohead y ROSALÍA en «De tu estantería», cada uno con «Seguir»

#### Scenario: Artista ya seguido

- **WHEN** el usuario sigue a Radiohead desde «De tu estantería»
- **THEN** Radiohead pasa a «Tu radar» y sale de «De tu estantería»

#### Scenario: Registrar uno de la estantería

- **WHEN** el usuario abre el paso 3 con tres álbumes en su estantería y toca «Registrar» en uno
- **THEN** se crea la entrada de diario de ese álbum y deja de ofrecerse

#### Scenario: Populares en el paso 4

- **WHEN** el usuario abre el paso 4 sin escribir
- **THEN** ve sugerencias con «Guardar» que no incluyen los álbumes de su estantería

