# duels Specification

## Purpose
Enfrentamientos directos entre dos artistas, dos discos o dos canciones: un solo duelo por par, voto único por cuenta y reglas de visibilidad del reparto. Origen: add-tournaments-phase1, ADR 0082.
## Requirements
### Requirement: Crear un enfrentamiento directo
Una persona con sesión y sin suspensión social SHALL poder crear un duelo entre dos entidades del catálogo del mismo
tipo: dos artistas, dos discos (release-groups) o dos canciones (grabaciones). Las dos entidades SHALL ser distintas y
existir en la base. Un duelo SHALL guardar quién lo creó; si esa cuenta se elimina, el duelo SHALL quedar sin creador.

#### Scenario: Duelo nuevo entre dos artistas
- **WHEN** una persona con sesión crea un duelo entre Chappell Roan y Sabrina Carpenter, y no existe ninguno entre ellas
- **THEN** la respuesta es `201` con el duelo creado y su creador es esa persona

#### Scenario: Tipos distintos
- **WHEN** alguien intenta enfrentar un artista con un disco
- **THEN** la respuesta es `400` con `VALIDATION_ERROR` y no se crea nada

#### Scenario: La misma entidad dos veces
- **WHEN** alguien intenta enfrentar un disco consigo mismo
- **THEN** la respuesta es `400` con `VALIDATION_ERROR`

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión intenta crear un duelo
- **THEN** la respuesta es `401` con `AUTH_REQUIRED`

#### Scenario: Cuenta suspendida
- **WHEN** una cuenta con suspensión social intenta crear un duelo
- **THEN** la petición se rechaza como el resto de la actividad social suspendida

### Requirement: Un solo duelo por par
Entre dos entidades SHALL existir como máximo un duelo, sin importar el orden en que se nombren. La unicidad SHALL
imponerse en la base (forma canónica del par más índice único), no solo en la aplicación. Crear un duelo que ya existe
SHALL devolver el existente.

#### Scenario: El par ya existe en otro orden
- **WHEN** existe "Taylor Swift vs Beyoncé" y alguien crea "Beyoncé vs Taylor Swift"
- **THEN** la respuesta es `200` con el duelo existente y no se crea otro

#### Scenario: Dos creaciones simultáneas
- **WHEN** dos personas crean el mismo par al mismo tiempo
- **THEN** queda un solo duelo y ambas reciben el mismo id

### Requirement: Votar en un duelo
Una persona con sesión y sin suspensión social SHALL poder votar por uno de los dos lados de un duelo. Cada cuenta
SHALL tener como máximo un voto por duelo, impuesto en la base. La persona SHALL poder cambiar su voto al otro lado o
retirarlo. Votar SHALL NOT crear ni modificar valoraciones.

#### Scenario: Primer voto
- **WHEN** una persona vota por el lado A de un duelo en el que no había votado
- **THEN** queda un voto suyo por A y la respuesta incluye el reparto de votos

#### Scenario: Cambiar el voto
- **WHEN** esa persona vota luego por el lado B
- **THEN** su único voto pasa a B y el total no cambia

#### Scenario: Retirar el voto
- **WHEN** retira su voto
- **THEN** no queda voto suyo en ese duelo y deja de ver el reparto

#### Scenario: Votar no toca las notas
- **WHEN** una persona vota por un disco que no había valorado
- **THEN** ese disco sigue sin valoración suya

### Requirement: El reparto se ve después de votar
El reparto de votos (porcentaje y votos por lado) SHALL devolverse solo a quien ya votó en ese duelo. A quien no votó
(con o sin sesión) SHALL devolvérsele solo el total de votos. Ningún listado SHALL mostrar quién votó por cada lado.

#### Scenario: Sin votar
- **WHEN** alguien que no votó abre un duelo con 1.284 votos
- **THEN** ve "1.284 votos" y ningún porcentaje

#### Scenario: Después de votar
- **WHEN** vota
- **THEN** ve el porcentaje y los votos de cada lado

### Requirement: Límites de creación y voto
La creación de duelos SHALL limitarse a 30 por cuenta por día y los votos a 300 por cuenta por hora, con el límite
compartido entre instancias. Al superarse SHALL responderse `429` sin crear ni registrar nada.

#### Scenario: Demasiados duelos
- **WHEN** una cuenta intenta crear su duelo número 31 del día
- **THEN** la respuesta es `429` y no se crea el duelo

### Requirement: Borrado de una cuenta
Al eliminar una cuenta SHALL borrarse sus votos en duelos; los duelos que creó SHALL conservarse sin creador, con sus
votos y comentarios de otras personas.

#### Scenario: Cuenta eliminada
- **WHEN** se elimina una cuenta que creó un duelo y votó en otros
- **THEN** sus votos desaparecen de los conteos y el duelo que creó sigue existiendo

### Requirement: Descartar un duelo
Con sesión, «No conozco a ninguno» SHALL guardar que esa cuenta descartó el duelo, una sola vez aunque se repita. Un duelo descartado MUST NOT
volver a ofrecerse para votar en la tanda de Torneos ni en «Para jugar», y SHALL seguir en los listados y en su página. Votarlo SHALL borrar
el descarte. El descarte MUST ser privado, MUST NOT contar como voto y MUST borrarse con la cuenta. Sin sesión MUST NOT guardarse nada. Un
duelo de liga o en vivo MUST NOT poder descartarse.

#### Scenario: Descartar con sesión
- **WHEN** una persona con sesión toca «No conozco a ninguno» y vuelve a abrir Torneos
- **THEN** ese duelo no está en la tanda y sigue en `/duels`

#### Scenario: Votar después
- **WHEN** vota en su página un duelo que había descartado
- **THEN** el voto se registra y el descarte se borra

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión pide descartar un duelo
- **THEN** la respuesta es 401 y no se guarda nada

### Requirement: Empezar un enfrentamiento sin lado fijado
`/<locale>/duels/new` sin `a` SHALL ofrecer, con sesión, elegir el tipo (artista, disco o canción) y buscar el primer lado entre el catálogo ya
guardado; elegirlo SHALL llevar a `/<locale>/duels/new?a=<tipo>:<id>`, donde se elige el otro lado. Sin sesión SHALL llevar a entrar y volver
aquí. Con `a` presente pero inválido SHALL responder con la página 404 del sitio.

#### Scenario: Empezar desde el menú Crear
- **WHEN** alguien con sesión abre `/es/duels/new`, elige «Disco» y toca un disco de los resultados
- **THEN** llega a `/es/duels/new?a=release-group:<id>` con ese disco fijado

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/es/duels/new`
- **THEN** es redirigido al inicio de sesión

#### Scenario: Lado inválido
- **WHEN** se abre `/es/duels/new?a=otra-cosa`
- **THEN** se muestra la página 404

