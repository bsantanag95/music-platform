# tournaments Specification

## Purpose
El torneo como agregado de cuadros personales: participantes y siembra fijos, un cuadro por cuenta, qué elecciones cuentan como voto (solo las hechas a mano) y cómo se resuelve y mantiene al día el cuadro de la comunidad.
## Requirements
### Requirement: Torneo como conjunto fijo de participantes
Cada cuadro SHALL pertenecer a un torneo: el conjunto de sus participantes (tipo, tamaño, entidades del
catálogo y, si es de músicos, instrumento) y la
siembra del cuadro que lo originó. Crear un cuadro desde cero SHALL crear su torneo. Los participantes y el instrumento de un torneo SHALL
ser fijos, y un cuadro armado sobre él SHALL tener su mismo instrumento. Los cuadros existentes antes de este cambio SHALL quedar cada uno en un torneo propio con sus participantes y
su siembra.

#### Scenario: Cuadro nuevo
- **WHEN** alguien arma un cuadro de 16 discos desde una discografía
- **THEN** se crea un torneo con esos 16 discos y su siembra, y el cuadro pertenece a él

#### Scenario: Cuadro de la fase 1
- **WHEN** se aplica la migración sobre una base con cuadros de la fase 1
- **THEN** cada cuadro queda en un torneo propio con sus participantes y su siembra

#### Scenario: Arma la tuya en un torneo de músicos
- **WHEN** alguien toca "Arma la tuya" en un torneo de bateristas
- **THEN** su cuadro es de bateristas, con los mismos participantes

### Requirement: Arma la tuya sobre un cuadro
Quien puede ver un cuadro o la página de su torneo SHALL poder armar el suyo en ese torneo: un cuadro propio nuevo con
los mismos participantes y la misma siembra, sin elecciones, que nace con la audiencia por defecto de la cuenta (capability
`default-audience`; sin preferencia, la de las listas). Cada cuenta SHALL tener a lo sumo un
cuadro por torneo (índice único en la base); si ya tiene uno, "Arma la tuya" SHALL llevarla al suyo, sin cambiar su audiencia. Sin sesión, en la
página del torneo SHALL poder jugarlo entero en el navegador sin escribir nada en el servidor; lo jugado SHALL guardarse
solo en ese navegador y SHALL no contar en el resultado de la comunidad. Al registrarse o iniciar sesión desde ahí, SHALL
volver a la página del torneo y crear su cuadro con esas elecciones, validadas con las mismas reglas que el editor; si ya
tenía un cuadro en ese torneo, SHALL conservarse el suyo. En el cuadro compartido de otra persona, sin sesión SHALL poder
jugarlo igual, con la siembra del torneo y no la del cuadro compartido, y guardarlo de la misma forma; si el torneo no
tiene página, SHALL usarse la intención de Lámina existente. El dueño del cuadro copiado SHALL poder cambiar su propia
siembra, no los participantes. El cuadro con el que alguien crea un torneo SHALL seguir naciendo "Solo yo".

#### Scenario: Jugar el torneo de otra persona
- **WHEN** alguien con sesión y sin audiencia por defecto toca "Arma la tuya" en el cuadro público de Ana
- **THEN** se crea su cuadro para seguidores en el mismo torneo, con los mismos participantes y sin elecciones, y llega a su editor

#### Scenario: Con audiencia por defecto
- **WHEN** alguien con audiencia por defecto "Privado" toca "Arma la tuya"
- **THEN** su cuadro nace "Solo yo"

#### Scenario: Crear un torneo
- **WHEN** alguien con audiencia por defecto "Público" arma un cuadro nuevo desde una discografía
- **THEN** el cuadro nace "Solo yo" y el torneo no tiene página hasta que lo publique

#### Scenario: Ya lo jugó
- **WHEN** alguien que ya tiene un cuadro en ese torneo toca "Arma la tuya"
- **THEN** llega a su cuadro existente, con la audiencia que tenía, y no se crea otro

#### Scenario: Sin sesión
- **WHEN** un visitante sin cuenta abre el cuadro compartido de Ana, cuyo torneo tiene página, y toca «Jugar»
- **THEN** juega ahí mismo con la siembra del torneo, aunque Ana haya cambiado la suya, sin crear nada en el servidor

#### Scenario: Sin sesión y sin página del torneo
- **WHEN** un visitante sin cuenta abre un cuadro cuyo torneo no tiene página
- **THEN** va al registro con la intención de Lámina y, al volver con sesión, ve el mismo cuadro con el botón listo

#### Scenario: Jugar sin cuenta
- **WHEN** un visitante sin cuenta toca «Jugar» en la página de un torneo y elige ganadores hasta el campeón
- **THEN** ve su campeón sin haber creado nada en el servidor, y el resultado de la comunidad no cambia

#### Scenario: Guardar al registrarse
- **WHEN** ese visitante toca «Guarda tu cuadro», crea su cuenta y vuelve
- **THEN** tiene su cuadro en ese torneo, con su audiencia por defecto y las mismas elecciones, y sus elecciones a mano empiezan a contar

#### Scenario: Ya tenía cuadro
- **WHEN** alguien juega sin sesión un torneo que ya jugó con su cuenta e inicia sesión para guardar
- **THEN** se conserva su cuadro de antes, no se pisa, y se le avisa

#### Scenario: El torneo cambió
- **WHEN** las elecciones guardadas en el navegador ya no encajan con los participantes del torneo
- **THEN** se crea su cuadro sin elecciones y se le avisa que las tendrá que volver a hacer

### Requirement: Qué cuenta como voto
Cada elección hecha a mano en un cuadro de un torneo SHALL contar como una preferencia por pares: el ganador le ganó al
otro participante de ese cruce. Las elecciones de "Resolver por mis notas" y "No conozco a ninguno" SHALL guardarse como
automáticas y no contar. Las elecciones de la fase 1, de las que no se sabe si fueron automáticas, SHALL no contar. Una
jugada SHALL ser un cuadro con al menos una elección que cuenta. Las elecciones SHALL contar de forma anónima, sea cual
sea la audiencia del cuadro, y SHALL dejar de contar si el cuadro se borra, se oculta por moderación o su cuenta se
desactiva o elimina.

#### Scenario: Elección a mano
- **WHEN** alguien elige a mano a Radiohead sobre Blur en su cuadro
- **THEN** el torneo suma una preferencia "Radiohead le ganó a Blur"

#### Scenario: Resuelto por notas
- **WHEN** alguien resuelve una ronda con "Resolver por mis notas"
- **THEN** esas elecciones avanzan su cuadro pero no suman preferencias al torneo

#### Scenario: Cuadro privado
- **WHEN** alguien juega a mano un cuadro "Solo yo"
- **THEN** sus elecciones cuentan en el resultado de la comunidad sin revelar quién las hizo

### Requirement: Cuadro de la comunidad
Un torneo de eliminación directa o de grupos SHALL tener un cuadro de la comunidad con la siembra del cuadro original, resuelto ronda por ronda. Cada cruce
SHALL ganarlo, en este orden: quien tiene más votos directos contra el otro en ese torneo; si no hay votos directos o hay
empate, quien tiene mayor fuerza en un modelo de comparación por pares (Bradley-Terry) ajustado con todas las preferencias
del torneo; si ninguno de los dos tiene preferencias, quien tiene mayor nota media de la casa; y si persiste el empate, la
mejor siembra. En un torneo de músicos la nota media MUST NOT usarse: decide la siembra. Cada cruce SHALL indicar cuántos votos directos lo respaldan y con qué criterio se resolvió. El cuadro de la
comunidad SHALL mostrarse solo desde 3 jugadas; antes, SHALL decirse cuántas faltan.

#### Scenario: Votos directos
- **WHEN** en un torneo 5 elecciones dieron a A sobre B y 2 a B sobre A, y A y B se cruzan en el cuadro de la comunidad
- **THEN** gana A y el cruce dice "7 votos"

#### Scenario: Sin votos directos
- **WHEN** A y B se cruzan en semifinales de la comunidad y ninguna jugada los enfrentó
- **THEN** gana el de mayor fuerza según todas las preferencias del torneo y el cruce lo indica como estimado

#### Scenario: Pocas jugadas
- **WHEN** un torneo tiene 2 jugadas
- **THEN** su página dice que falta 1 jugada para ver el cuadro de la comunidad

#### Scenario: Torneo de músicos sin votos en un cruce
- **WHEN** en un torneo de guitarristas nadie resolvió a mano un cruce y uno de los dos tiene mejor nota media como artista
- **THEN** pasa el de mejor siembra

#### Scenario: Torneo sin cuadro
- **WHEN** un torneo «El que gana sigue» tiene 10 jugadas
- **THEN** su página muestra con quién termina la gente y no un cuadro de la comunidad

#### Scenario: Canción por canción sin cuadro
- **WHEN** un torneo «Canción por canción» tiene 10 jugadas
- **THEN** su página muestra el marcador de los dos discos y no un cuadro de la comunidad

### Requirement: Resultado recalculado y guardado
El resultado de la comunidad SHALL recalcularse cuando cambian las elecciones que cuentan en un torneo (en segundo plano,
sin demorar a quien elige) y SHALL guardarse por torneo: campeón, finalista, posición alcanzada por cada participante,
número de jugadas y estadísticas por participante. Las superficies que lo muestran (página del torneo, palmarés en el catálogo) SHALL leer lo guardado.
El cálculo SHALL ser determinista: con las mismas preferencias, el mismo resultado.

#### Scenario: Nueva jugada
- **WHEN** alguien completa su cuadro de un torneo con 4 jugadas
- **THEN** poco después la página del torneo muestra 5 jugadas y el resultado recalculado

### Requirement: Formato del torneo
El torneo SHALL guardar el formato del cuadro que lo creó (eliminación directa, grupos más eliminación, «El que gana sigue» o «Canción por canción»). "Arma la tuya" SHALL crear el
cuadro con ese formato y, en «El que gana sigue», con el mismo orden de entrada.

#### Scenario: Arma la tuya en un torneo de grupos
- **WHEN** alguien toca "Arma la tuya" en un torneo de grupos de 16
- **THEN** su cuadro es de grupos de 16, con los mismos grupos

#### Scenario: Arma la tuya en El que gana sigue
- **WHEN** alguien toca "Arma la tuya" en un torneo «El que gana sigue» de 13 participantes
- **THEN** su partida es de ese formato, con los mismos 13 en el mismo orden

#### Scenario: Arma la tuya en Canción por canción
- **WHEN** alguien toca "Arma la tuya" en un torneo «Canción por canción» de 12 cruces
- **THEN** su partida enfrenta los mismos dos discos con los mismos 12 cruces

### Requirement: Fase de grupos de la comunidad
En un torneo de grupos, cada duelo de grupo elegido a mano SHALL contar como preferencia por pares, como un cruce. El cuadro de la
comunidad SHALL resolver cada duelo de grupo con el mismo criterio que un cruce, armar las tablas con el desempate del formato y jugar la
eliminación con sus clasificados.

#### Scenario: Tabla de la comunidad
- **WHEN** un torneo de grupos tiene 3 jugadas
- **THEN** la comunidad tiene una tabla por grupo y su eliminación sale de los dos primeros de cada una

### Requirement: Torneo oficial

Un `admin` (permiso `editorial.publish`) SHALL poder armar un cuadro como **torneo oficial** desde el editor de cuadros. El cuadro
SHALL ser propiedad de la cuenta curadora `@exploracion`, nacer sin publicar (audiencia `private`) y sembrarse con el orden en que se
eligieron los participantes, sin leer las valoraciones ni los favoritos de quien lo arma. Sus fuentes SHALL ser el buscador y la
discografía de un artista. Una cuenta sin ese permiso SHALL NOT poder armar un torneo oficial, y la opción SHALL NOT mostrarse.

Un torneo es oficial si su cuadro de origen es de la cuenta curadora. Un cuadro oficial SHALL NOT jugarse desde su propia página: no
guarda elecciones, no cuenta como jugada y no tiene campeón; se juega con «Arma la tuya».

#### Scenario: Un admin arma un torneo oficial
- **WHEN** un admin elige «torneo oficial» y arma un cuadro con sus participantes
- **THEN** se crea un cuadro de `@exploracion`, sin publicar, con los participantes en el orden elegido

#### Scenario: Quien no es admin no lo ve ni lo manda
- **WHEN** una cuenta sin `editorial.publish` abre el editor de cuadros o manda la opción oficial
- **THEN** no ve la opción y el servidor responde `403`

#### Scenario: Las notas del admin no siembran
- **WHEN** un admin con valoraciones arma un torneo oficial
- **THEN** la siembra es el orden elegido, no sus notas

### Requirement: Gestionar un torneo oficial

Un admin SHALL poder abrir un cuadro oficial en `/me/cards/<id>` aunque no sea suyo, ver su vista previa, cambiar el título, la siembra
y los participantes (con las mismas reglas que un cuadro propio: solo mientras nadie más lo juega) y **publicarlo** o **retirarlo**.
Publicar SHALL poner el cuadro `public` y registrar la acción; retirar SHALL volverlo `private` y registrarla, sin tocar los cuadros de
quienes ya jugaron el torneo. La audiencia de un cuadro oficial SHALL NOT cambiar por otra ruta. Una cuenta sin el permiso SHALL
recibir `404` al abrir un cuadro oficial.

#### Scenario: Publicar
- **WHEN** un admin publica un torneo oficial
- **THEN** su página existe, entra en `/tournaments` y cualquier persona con sesión puede jugarlo con «Arma la tuya»

#### Scenario: Retirar
- **WHEN** un admin retira un torneo oficial que otras personas ya jugaron
- **THEN** deja de listarse y su página deja de abrirse, y los cuadros de quienes lo jugaron no cambian

#### Scenario: Cambiar la audiencia por otra ruta
- **WHEN** se intenta cambiar la audiencia de un cuadro oficial con `PATCH /api/me/cards/[id]`
- **THEN** se rechaza con `400`

### Requirement: Insignia y lista de torneos oficiales

Un torneo oficial SHALL llevar la insignia «Oficial» en las tarjetas de `/tournaments` y en su página. `/admin` SHALL listar los
torneos oficiales con su estado (sin publicar, publicado o retirado) y un enlace para gestionarlos, solo con `editorial.publish`.

#### Scenario: Insignia
- **WHEN** una persona abre `/tournaments` y hay un torneo oficial publicado
- **THEN** su tarjeta lleva la insignia «Oficial»

#### Scenario: Lista del admin
- **WHEN** un admin abre `/admin`
- **THEN** ve los torneos oficiales sin publicar, publicados y retirados, cada uno con su enlace

### Requirement: Fuentes de participantes del catálogo

El editor de cuadros SHALL ofrecer a cualquier persona con sesión dos fuentes de participantes además de las existentes: **un premio** y
**una lista oficial**. Las dos SHALL cargar los participantes en la selección del formulario, donde se pueden quitar, agregar y
reordenar antes de crear; crear el cuadro SHALL funcionar igual que con cualquier otra fuente.

De **un premio** SHALL poder elegirse una categoría de una ceremonia, con sus nominados resueltos contra el catálogo y en su orden, o
sus ganadores en todas las ceremonias, de la más reciente a la más antigua. Los nominados sin resolver SHALL omitirse. Solo SHALL
ofrecerse categorías con 4 o más participantes resueltos. El tipo de participante (disco, canción o artista) SHALL ser el de la
categoría.

De **una lista oficial** SHALL cargarse el contenido, en su orden, de una lista editorial publicada del tipo elegido con 4 o más ítems.

En un torneo oficial las dos fuentes SHALL ofrecerse junto a la discografía y el buscador; las fuentes de datos privados SHALL seguir sin
ofrecerse.

#### Scenario: Nominados de una categoría
- **WHEN** una persona elige un premio, una ceremonia y una categoría con 5 nominados resueltos
- **THEN** el formulario carga esos 5 en su orden, con el tipo de la categoría y un nombre propuesto

#### Scenario: Ganadores a lo largo de los años
- **WHEN** elige «Ganadores» de una categoría
- **THEN** carga el ganador de cada ceremonia, de la más reciente a la más antigua

#### Scenario: Una categoría con pocos resueltos no se ofrece
- **WHEN** una categoría tiene menos de 4 nominados resueltos
- **THEN** no aparece entre las que se pueden elegir

#### Scenario: Una lista oficial
- **WHEN** una persona elige una lista oficial publicada de discos con 8 ítems
- **THEN** el formulario carga los 8 en el orden de la lista y puede editarlos antes de crear

#### Scenario: Sin sesión
- **WHEN** una petición sin sesión pide las fuentes
- **THEN** el servidor responde `401`

### Requirement: Borrado de torneos oficiales

Una persona con `editorial.publish` SHALL poder borrar un torneo oficial **no publicado** (borrador o retirado) en el que **nadie más tenga
cuadro**, sea público o privado. Un torneo oficial publicado MUST retirarse antes de poder borrarse. Si existe el cuadro de cualquier otra
cuenta, el borrado MUST rechazarse con el código `OFFICIAL_TOURNAMENT_PLAYED` y el torneo MUST quedar como estaba. El borrado SHALL eliminar el
cuadro oficial, sus participantes y elecciones, y el torneo con sus entradas, y MUST NOT tocar ningún cuadro de otra cuenta. Sin el permiso,
MUST responder `ROLE_REQUIRED`. Cada borrado MUST dejar un registro con quién lo hizo, cuándo y el título del torneo, que sobrevive al borrado. Un torneo
publicado MUST rechazarse con `OFFICIAL_TOURNAMENT_PUBLISHED`.

#### Scenario: Borrar un borrador
- **WHEN** un admin borra un torneo oficial que nunca se publicó y nadie jugó
- **THEN** el torneo deja de existir y queda un registro con su título y quién lo borró

#### Scenario: Retirado y sin jugadas
- **WHEN** un admin borra un torneo oficial retirado en el que nadie tiene cuadro
- **THEN** se borra

#### Scenario: Publicado
- **WHEN** un admin intenta borrar un torneo oficial publicado
- **THEN** se rechaza con `OFFICIAL_TOURNAMENT_PUBLISHED` y debe retirarlo primero

#### Scenario: Ya lo jugó alguien
- **WHEN** una cuenta tiene su cuadro de ese torneo, aunque sea privado
- **THEN** el borrado se rechaza con `OFFICIAL_TOURNAMENT_PLAYED`, el torneo sigue retirado y el cuadro de esa cuenta no cambia

#### Scenario: Sin permiso
- **WHEN** una cuenta sin `editorial.publish` intenta borrarlo
- **THEN** se rechaza con `ROLE_REQUIRED`

### Requirement: Estadísticas del torneo
La página de un torneo de cuadro SHALL mostrar, desde 3 jugadas, una tabla con cada participante y: en cuántos cuadros
terminados fue elegido campeón y su porcentaje; en cuántos llegó a la final; cuántos cruces ganó sobre los que jugó y su
porcentaje; y hasta qué ronda llega normalmente (la mediana de la ronda alcanzada en los cuadros terminados, la menor de
las dos centrales si son pares). SHALL contar las mismas jugadas que el cuadro de la comunidad y solo las elecciones
hechas a mano; un cuadro SHALL considerarse terminado si su final se eligió a mano. La tabla SHALL ordenarse por veces
campeón, luego veces en la final, luego cruces ganados y luego la siembra, y SHALL no mostrar nombres de quienes jugaron.
Con menos de 3 jugadas SHALL no mostrarse.

#### Scenario: Veces campeón
- **WHEN** un torneo tiene 10 cuadros terminados y en 4 la gente eligió campeón a A
- **THEN** la fila de A dice que fue campeón 4 veces, el 40 %, y aparece antes que quienes lo fueron menos

#### Scenario: Lo automático no cuenta
- **WHEN** alguien resuelve a mano solo los primeros cruces y el resto se completa en automático
- **THEN** sus cruces a mano suman a «Cruces», pero su cuadro no cuenta como terminado ni suma campeón ni final

#### Scenario: Ronda típica
- **WHEN** en 5 cuadros terminados B quedó eliminado en cuartos, cuartos, semifinales, final y final
- **THEN** la fila de B dice que llega a semifinales

#### Scenario: Pocas jugadas
- **WHEN** un torneo tiene 2 jugadas
- **THEN** su página no muestra la tabla de estadísticas

