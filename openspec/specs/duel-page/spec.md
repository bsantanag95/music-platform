# duel-page Specification

## Purpose
Página propia de cada duelo: los dos lados, el voto, el reparto para quien votó, los comentarios con el lado votado de su autor y la imagen para compartir. Origen: add-tournaments-phase1, ADR 0082.
## Requirements
### Requirement: Página propia de cada duelo
Cada duelo SHALL tener una página pública en `/<locale>/duels/<id>`, visible sin sesión, con los dos lados (nombre,
enlace a su página del catálogo e imagen), el total de votos y, para quien ya votó, el reparto. Un id inexistente
SHALL responder con la página 404 del sitio.

#### Scenario: Abrir un duelo sin sesión
- **WHEN** alguien sin sesión abre la dirección de un duelo
- **THEN** ve los dos lados, el total de votos y la invitación a votar, sin porcentajes

#### Scenario: Duelo inexistente
- **WHEN** se abre `/es/duels/<id>` con un id que no existe
- **THEN** se muestra la página 404

### Requirement: Votar con un toque
La página SHALL mostrar el duelo en vertical, un lado arriba y otro abajo, y votar SHALL ser un solo toque o clic sobre
un lado, o las flechas ↑ y ↓ del teclado. Cada lado SHALL ser un botón accesible con su nombre y estado (votado o no).
Tras votar SHALL mostrarse el reparto con su barra y el lado propio marcado, y la opción de cambiar el voto.

#### Scenario: Votar con el teclado
- **WHEN** una persona con sesión enfoca el duelo y pulsa ↓
- **THEN** su voto queda en el lado de abajo y aparece el reparto

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla recorre el duelo
- **THEN** anuncia cada lado como botón con su nombre y, tras votar, cuál está elegido

### Requirement: Imágenes de los lados
Un artista SHALL mostrarse con su foto solo si tiene foto de Commons con licencia y no bloqueada; si no, con la carátula que
representa a su retrato (la del disco mejor valorado o, sin nota suficiente, el más antiguo con año de Principal y, sin carátulas allí, la primera sección con carátula
entre Sencillos, En vivo, Recopilatorios y Otros; nunca Apariciones), a su tamaño de miniatura y sin ampliarla; y sin ninguna, con sus
iniciales sobre un color estable derivado del artista. Un disco o una canción SHALL mostrar la carátula a su tamaño de
miniatura (sin ampliarla) sobre el color de su mitad; sin carátula, la ficha tipográfica.

#### Scenario: Artista sin foto con carátula
- **WHEN** un lado es un artista sin foto de Commons y su único lanzamiento con carátula es un sencillo
- **THEN** se muestra la carátula del sencillo a su tamaño de miniatura, sin crédito de foto

#### Scenario: Artista sin foto ni carátulas
- **WHEN** un lado es un artista sin foto de Commons y ningún disco propio con carátula
- **THEN** se muestran sus iniciales, con el mismo color en todos sus duelos

#### Scenario: Disco contra disco
- **WHEN** el duelo es entre dos discos
- **THEN** cada carátula se ve a su tamaño de miniatura, no estirada a toda la mitad

### Requirement: Comentarios del duelo
La página SHALL incluir la caja de comentarios con el duelo como objeto, con respuestas, likes, reporte y moderación
como en el catálogo y sin temas.

#### Scenario: Comentar un duelo
- **WHEN** una persona con sesión publica un comentario en un duelo
- **THEN** el comentario aparece en la página del duelo

### Requirement: Entrada desde el catálogo
Las páginas de artista, disco y canción SHALL ofrecer "Enfrentar con…" como un botón «VS» (con ese texto como nombre
accesible y `title`), que abre la creación de un duelo con esa entidad fijada en un lado y un buscador del mismo tipo para el
otro. Confirmar SHALL llevar a la página del duelo, nuevo o existente.

#### Scenario: Enfrentar desde un artista
- **WHEN** una persona elige "Enfrentar con…" en la página de Chappell Roan y luego elige a Sabrina Carpenter
- **THEN** llega a la página del duelo entre ambas

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión elige "Enfrentar con…"
- **THEN** se le pide entrar y, al hacerlo, vuelve a la creación con el mismo lado fijado

### Requirement: Compartir el duelo
La página SHALL tener el botón Compartir con la hoja existente, y sus metadatos SHALL incluir título "A vs B" e imagen
del enlace del duelo.

#### Scenario: Pegar el enlace en un chat
- **WHEN** se pega la dirección de un duelo en una app que lee Open Graph
- **THEN** aparece la tarjeta con los dos lados y sin porcentajes

### Requirement: Compartir el voto propio

Después de votar, el duelo SHALL ofrecer "Compartir mi voto", que abre la hoja de compartir con la imagen "Mi voto" del lado
votado. Sin voto MUST NOT aparecer.

#### Scenario: Tras votar
- **WHEN** quien tiene sesión vota el lado B
- **THEN** aparece "Compartir mi voto" y la hoja usa la referencia `<id>.b`

### Requirement: Duelos de liga
Un duelo de liga SHALL mostrar la miga de su liga (liga, división y jornada) y su ventana: abierto con su cierre, o cerrado con el reparto y
los puntos. SHALL poder votarse, cambiarse o retirarse solo con la ventana abierta (`DUEL_CLOSED`, 409, fuera de ella). Al cerrar, el
reparto SHALL verse sin votar.

#### Scenario: Votar fuera de plazo
- **WHEN** alguien vota en un duelo de liga cuya jornada cerró
- **THEN** la respuesta es `409` con `DUEL_CLOSED` y el voto no cambia

#### Scenario: Duelo cerrado
- **WHEN** se abre un duelo de liga cerrado sin haber votado
- **THEN** se ven el reparto y los puntos del partido

### Requirement: Duelos de un torneo en vivo
Un duelo de un torneo en vivo SHALL mostrar la miga de su torneo, su ronda y su ventana de voto. Al cerrar SHALL mostrar el reparto congelado y
quién avanza, con el criterio si fue un desempate.

#### Scenario: Duelo cerrado por desempate
- **WHEN** se abre un duelo en vivo cerrado con igualdad de votos
- **THEN** se ve quién avanzó y con qué criterio

### Requirement: Crédito de las fotos del duelo
Donde un duelo muestre la foto de un artista (su página, Torneos e Inicio) SHALL verse el autor y la licencia de cada foto junto al duelo, con
enlace al archivo y a la licencia cuando se conozcan, sin tener que votar ni abrir nada. Un lado sin foto, un disco o una canción MUST NOT generar crédito.

#### Scenario: Dos artistas con foto
- **WHEN** se abre un duelo entre dos artistas con foto de Commons
- **THEN** se ven el autor y la licencia de las dos

#### Scenario: Duelo de discos
- **WHEN** el duelo es entre dos discos
- **THEN** no aparece la línea de créditos

