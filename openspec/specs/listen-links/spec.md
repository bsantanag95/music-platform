# listen-links Specification

## Purpose
Que cualquiera pueda escuchar a un participante antes de votar: el enlace de YouTube o Spotify que pone quien creó el torneo y, siempre, las búsquedas en los dos servicios.
## Requirements
### Requirement: Escuchar a cada participante
Cada lado SHALL tener un botón «Escuchar» en el juego de un cuadro, la página de un enfrentamiento, la tanda de la portada de Torneos, el enfrentamiento de
Inicio y los cruces de un torneo en vivo. El botón SHALL verse igual en los dos lados, tengan o no enlace del creador, y SHALL abrir un menú con «Buscar en
YouTube» y «Buscar en Spotify». La búsqueda SHALL usar el nombre del artista o, en un disco o una canción, el título y su artista. SHALL estar disponible sin
sesión y cada opción SHALL abrirse en otra pestaña.

#### Scenario: Participante sin enlace
- **WHEN** alguien abre «Escuchar» en un disco sin enlace del creador
- **THEN** ve las dos búsquedas y al elegir una se abre en otra pestaña con el título y el artista

#### Scenario: Enfrentamiento directo
- **WHEN** se abre un enfrentamiento directo
- **THEN** los dos lados ofrecen solo las búsquedas

#### Scenario: Volver al cruce
- **WHEN** alguien vuelve a la pestaña del torneo después de escuchar
- **THEN** sigue en el mismo cruce, sin voto emitido

### Requirement: Escuchar no vota
Abrir «Escuchar», moverse por su menú o elegir una opción MUST NOT votar ni elegir un lado, con el ratón, el teclado o el tacto. Con el foco en el botón o en
el menú, las flechas MUST NOT elegir, y Escape SHALL cerrar el menú sin salir del juego. Votar MUST NOT exigir haber escuchado, y la aplicación MUST NOT
registrar quién abrió un enlace.

#### Scenario: Flechas con el menú abierto
- **WHEN** en el juego de un cuadro se abre «Escuchar» y se pulsa flecha abajo
- **THEN** se mueve dentro del menú y el cruce sigue sin resolver

#### Scenario: Escape
- **WHEN** se pulsa Escape con el menú abierto
- **THEN** se cierra el menú, el foco vuelve a «Escuchar» y el juego sigue abierto

#### Scenario: Votar sin escuchar
- **WHEN** alguien toca un lado sin haber abierto «Escuchar»
- **THEN** el voto se registra como siempre

### Requirement: Enlace del creador
El creador de un cuadro, una liga o un torneo en vivo SHALL poder poner un enlace por participante. SHALL aparecer primero en el menú de ese participante, con
el nombre del servicio y sin el de quien lo puso, en todos los cruces del torneo. Las búsquedas SHALL seguir debajo. En un cuadro SHALL verse también en los
de quienes usan «Arma la tuya»; en una liga SHALL mantenerse en las temporadas siguientes. La página de un partido de liga o de un cruce en vivo SHALL mostrar
los enlaces de su liga o su torneo.

#### Scenario: Avanza de ronda
- **WHEN** un participante con enlace pasa a la ronda siguiente
- **THEN** su enlace sigue en el menú sin volver a ponerlo

#### Scenario: Arma la tuya
- **WHEN** alguien juega su propio cuadro en un torneo con enlaces
- **THEN** ve los enlaces del torneo original y no puede editarlos

#### Scenario: Temporada nueva
- **WHEN** empieza otra temporada de una liga con enlaces
- **THEN** los participantes los conservan

### Requirement: Editar los enlaces
La página del cuadro, la liga o el torneo en vivo SHALL mostrar solo a su creador «Enlaces para escuchar», con los participantes, cuántos tienen enlace y la
opción de poner, cambiar o quitar cada uno por separado. SHALL poder hacerlo antes, durante y después del torneo, y MUST NOT cambiar votos, cruces ni
resultados. Cualquier otra cuenta SHALL recibir `403`, también quien juega «Arma la tuya», y una cuenta suspendida MUST NOT poder editarlos. Una entidad que no
participa SHALL rechazarse.

#### Scenario: Cambiar un enlace caído
- **WHEN** el creador cambia un enlace con votos ya emitidos
- **THEN** el menú muestra el nuevo y los votos quedan igual

#### Scenario: Otra cuenta
- **WHEN** una cuenta que no creó la liga intenta poner un enlace
- **THEN** la API responde `403` y no guarda nada

#### Scenario: Quitar
- **WHEN** el creador quita un enlace
- **THEN** el participante vuelve a ofrecer solo las búsquedas

### Requirement: Direcciones que valen
Solo SHALL aceptarse contenido de YouTube y Spotify, reconocido por su dominio exacto: de YouTube un video, un Short o una lista; de Spotify una canción, un
disco o un artista. Una canción SHALL aceptar un video, un Short o una canción; un disco, además, una lista de YouTube o un disco de Spotify; un artista,
también su página de Spotify. El sistema SHALL guardar el identificador del contenido y construir la dirección a partir de él, sin los parámetros pegados.
MUST NOT visitar la dirección. Un rechazo SHALL explicar qué se acepta y conservar lo escrito.

#### Scenario: Enlace compartido con seguimiento
- **WHEN** el creador pega `https://youtu.be/<id>?si=abc`
- **THEN** se guarda el video y el menú abre la dirección sin `si`

#### Scenario: Dominio parecido
- **WHEN** pega `https://youtube.com.ejemplo.net/watch?v=<id>`
- **THEN** la API responde `400` y no guarda nada

#### Scenario: Canal o enlace acortado
- **WHEN** pega un canal de YouTube o un `spotify.link`
- **THEN** ve que hace falta el enlace de un video, una lista, una canción, un disco o un artista, y su texto sigue en el campo

#### Scenario: Tipo que no corresponde
- **WHEN** pega un disco de Spotify para una canción
- **THEN** la API responde `400` y explica que hace falta una canción o un video

