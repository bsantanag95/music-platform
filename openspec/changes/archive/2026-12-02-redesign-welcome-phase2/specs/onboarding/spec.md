## MODIFIED Requirements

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

### Requirement: Uso táctil del onboarding

Los controles de `/welcome` SHALL tener un área táctil de al menos 44 px de alto en móvil y los campos de texto SHALL usar 16 px en móvil para no provocar el zoom automático de iOS. Las carátulas decorativas de las listas de resultados SHALL ocultarse a las tecnologías de asistencia, y cada botón «Quitar», «Deshacer» o de acción de un resultado («Añadir», «Seguir», «Registrar», «Guardar») SHALL nombrar el elemento al que se refiere.

#### Scenario: Botones del flujo en móvil

- **WHEN** la bienvenida se muestra en un viewport de 375 px
- **THEN** «Terminar más tarde», el botón principal de la barra, los pasos del indicador, el conmutador Álbum/Canción, los botones de acción de los resultados, «Quitar» y «Deshacer» miden al menos 44 px de alto y los campos de búsqueda usan 16 px

### Requirement: Resumen al terminar el onboarding

Al cerrar el onboarding con éxito, el sistema SHALL mostrar un resumen de lo hecho en el flujo (favoritos guardados, artistas seguidos, escuchas registradas, elementos en Pendientes; solo los conteos mayores que cero) y los siguientes pasos, en lugar de redirigir de inmediato a Inicio. El resumen SHALL tener una **única acción principal**, «Ir a Inicio», y SHALL presentar el resto de las salidas como enlaces secundarios en una lista «También puedes»: primero, solo entre las cosas que la persona aún no hizo, elegir sus géneros en el perfil y valorar un disco; después explorar cuando esté activo y buscar gente. El onboarding SHALL cerrarse con «Terminar» en el último paso; la bienvenida SHALL NOT ofrecer otro botón que lo cierre antes («Terminar más tarde» sale sin cerrarlo).

#### Scenario: Resumen con lo hecho

- **WHEN** el usuario eligió 3 álbumes, siguió a 2 artistas, registró 1 escucha y guardó 2 elementos en Pendientes, y termina
- **THEN** ve «Todo listo» con 3 favoritos, 2 artistas seguidos, 1 escucha y 2 en Pendientes, y los siguientes pasos

#### Scenario: Terminar sin haber hecho nada

- **WHEN** el usuario salta los cuatro pasos sin elegir, seguir, registrar ni guardar nada y toca «Terminar»
- **THEN** el onboarding queda cerrado y el resumen no menciona conteos

#### Scenario: Terminar antes del último paso

- **WHEN** el usuario eligió dos álbumes en el paso 1 y, en el paso 2, sale con «Terminar más tarde»
- **THEN** los dos álbumes siguen siendo favoritos y el onboarding sigue pendiente: solo «Terminar» en el último paso lo cierra

#### Scenario: Sin cierre antes del último paso

- **WHEN** el usuario está en el paso 2
- **THEN** no ve «Saltar por ahora» ni «Terminar ahora»; puede avanzar, volver, ir a otro paso o salir con «Terminar más tarde»

#### Scenario: Sugerencias de lo que falta

- **WHEN** el usuario terminó sin registrar ninguna escucha
- **THEN** el resumen sugiere valorar un disco, y si sí registró una escucha no lo sugiere

#### Scenario: Una sola acción principal

- **WHEN** se muestra el resumen
- **THEN** «Ir a Inicio» es el único botón y las demás salidas son enlaces dentro de la lista «También puedes», con las sugerencias personales antes que Explorar y Buscar gente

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

### Requirement: La bienvenida se muestra con navegación reducida

La ruta `/[locale]/welcome` SHALL mostrarse como pantalla de foco: el Header SHALL reducirse al logo (enlazado a Inicio), a una salida **«Terminar más tarde»** que lleva a Inicio sin cerrar el onboarding y al selector de idioma, y el pie SHALL reducirse a la atribución de fuentes de datos y a los enlaces legales. La bienvenida SHALL NOT mostrar el buscador, la navegación general, las acciones rápidas, el menú de usuario ni los grupos de navegación, cuenta, recursos y redes del pie.

#### Scenario: Navegación reducida

- **WHEN** una persona abre `/welcome`
- **THEN** el Header solo tiene el logo, «Terminar más tarde» y el selector de idioma, y el pie solo tiene la atribución de fuentes y los enlaces legales

#### Scenario: Salida a Inicio

- **WHEN** la persona toca el logo desde la bienvenida
- **THEN** va a Inicio, el onboarding sigue pendiente y Inicio ofrece el enlace para retomarlo

#### Scenario: Terminar más tarde

- **WHEN** la persona eligió dos álbumes y toca «Terminar más tarde»
- **THEN** va a Inicio, los dos álbumes siguen siendo favoritos, el onboarding sigue pendiente e Inicio ofrece retomarlo

#### Scenario: Idioma

- **WHEN** la persona cambia de idioma desde el Header de la bienvenida
- **THEN** sigue en `/welcome` en el idioma elegido

#### Scenario: Al terminar, el sitio completo

- **WHEN** la persona cierra el onboarding y va a Inicio
- **THEN** el Header y el pie completos vuelven a mostrarse

## ADDED Requirements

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
