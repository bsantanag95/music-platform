# my-games Specification

## Purpose
Página Mis juegos (`/me/games`): todo lo que una persona armó o creó —cuadros, tier lists, Tops, ligas, torneos en vivo y enfrentamientos—, con su estado, lo que dejó a medias y los accesos para crear.
## Requirements
### Requirement: Página Mis juegos

El sistema SHALL ofrecer `/<locale>/me/games`, con sesión, titulada "Mis juegos" ("My games"), con todo lo que la persona armó o creó: cuadros, tier
lists, Tops, ligas, torneos en vivo y enfrentamientos directos. MUST ordenarse por la última modificación propia, la más reciente primero, y paginar
de a 24 con `?page=`. MUST NOT incluir lo que solo votó, los partidos de una liga ni los cruces de un torneo en vivo. Los datos de las tarjetas MUST
leerse por lote, sin una consulta por tarjeta.

#### Scenario: Todo junto
- **WHEN** una persona tiene un cuadro, una tier list y una liga
- **THEN** ve las tres tarjetas, la modificada más recientemente primero

#### Scenario: Un voto ajeno no reordena
- **WHEN** otra persona vota en un enfrentamiento antiguo que ella creó
- **THEN** su lugar en la página no cambia

#### Scenario: Solo votó
- **WHEN** una persona vota en una liga ajena
- **THEN** la liga no aparece en sus juegos

#### Scenario: Sin sesión
- **WHEN** una persona sin sesión abre `/es/me/games`
- **THEN** es redirigida al inicio de sesión

### Requirement: Pestañas de Mis juegos

La página SHALL tener las pestañas Todo, Cuadros, Tier lists y Tops, Ligas, En vivo y Enfrentamientos, hechas de enlaces con `?tab=` y la actual con
`aria-current="page"`. Un valor inválido MUST abrir Todo y una página más allá de la última MUST mostrar la última. Cambiar de pestaña MUST volver a la
primera página.

#### Scenario: Una pestaña
- **WHEN** se abre `/es/me/games?tab=leagues`
- **THEN** solo aparecen las ligas que la persona creó

#### Scenario: Parámetros inválidos
- **WHEN** se abre `/es/me/games?tab=otro&page=abc`
- **THEN** se ve la primera página de Todo

#### Scenario: Pestaña vacía
- **WHEN** la persona no creó ninguna liga y abre esa pestaña
- **THEN** la página lo dice y ofrece crear una

### Requirement: Estado y acción de cada tarjeta

Cada tarjeta SHALL mostrar qué es, su título, su estado, quién la ve y una sola acción. El estado MUST ser: en un cuadro, los cruces que faltan o el
campeón; en una tier list, los ubicados y los que siguen en la bandeja; en un Top, los puestos ocupados sobre el total; en una liga, la temporada y
la jornada en curso, o que terminó; en un torneo en vivo, la ronda y su cierre, cuándo empieza o el campeón; en un enfrentamiento, sus votos. Lo que
está a medias MUST llevar a su editor; un cuadro, una tier list o un Top terminados, a su página pública, donde se comparten; lo demás, a su página.

#### Scenario: Cuadro a medias
- **WHEN** a un cuadro de 32 le faltan 6 cruces por elegir
- **THEN** la tarjeta dice "Faltan 6 cruces" y su acción lleva a `/me/cards/<id>`

#### Scenario: Cuadro terminado
- **WHEN** el cuadro ya tiene campeón
- **THEN** la tarjeta nombra al campeón y su acción lleva a la página pública

#### Scenario: Cuadro de grupos
- **WHEN** un cuadro de grupos tiene los grupos resueltos y la eliminación sin empezar
- **THEN** cuenta como faltantes los cruces de la eliminación

#### Scenario: Oculta por moderación
- **WHEN** una liga o un torneo en vivo propio está oculto por moderación
- **THEN** la tarjeta dice "Oculta por moderación" y no tiene enlace

### Requirement: Aviso de lo pendiente

En la primera página de Todo, la página SHALL destacar el cuadro sin campeón o la tier list con ítems en la bandeja que se modificó más recientemente,
con cuánto falta y un botón que lleva a su editor. Sin ninguno, el aviso MUST omitirse. Un Top con puestos libres MUST NOT destacarse. Lo destacado
sigue en el listado.

#### Scenario: Dos cuadros a medias
- **WHEN** hay dos cuadros sin campeón
- **THEN** el aviso muestra el que se tocó último

#### Scenario: Solo un Top incompleto
- **WHEN** lo único sin terminar es un Top 5 con 4 discos
- **THEN** no hay aviso

### Requirement: Crear y estado vacío de Mis juegos

La página SHALL ofrecer un acceso "Crear" con cuadro, tier list, Top, torneo en vivo, liga y enfrentamiento, cada uno con una línea que lo explica.
Sin ningún juego, la página MUST explicar qué se puede armar y ofrecer esas mismas opciones. Al pie MUST enlazar al resumen del año y las
discografías en Progreso.

#### Scenario: Nada creado
- **WHEN** una persona sin juegos abre la página
- **THEN** ve la explicación y los accesos para crear, sin pestañas vacías ni aviso

### Requirement: Dirección de las altas

Las altas de cuadro, tier list y Top SHALL tener cada una su editor propio (`/brackets/new`, `/tier-lists/new`, `/tops/new`; capability
`game-editors`) y los accesos de Mis juegos SHALL llevar a ellos. `/me/cards` SHALL conservarse solo como redirección temporal: `?nueva=` y
`?desde=<id>` válidos llevan al editor que corresponde y, sin ninguno de los dos, a `/me/games`, conservando el idioma. `/me/cards/<id>` MUST NOT
cambiar. Los editores MUST volver a Mis juegos desde su enlace de vuelta y al borrar.

#### Scenario: Dirección anterior
- **WHEN** alguien con sesión abre `/es/me/cards`
- **THEN** llega a `/es/me/games`

#### Scenario: Intención conservada
- **WHEN** alguien se registra desde "Arma la tuya" y llega a `/es/me/cards?desde=<id>`
- **THEN** pasa directo al editor de ese tipo, sin pasar por Mis juegos

#### Scenario: Intención que ya no se ve
- **WHEN** `desde` es un identificador válido de una Lámina privada o inexistente
- **THEN** llega al editor de Top sin parámetros y no se revela nada de ella

#### Scenario: Acceso desde Mis juegos
- **WHEN** alguien toca «Tier list» entre los accesos para crear
- **THEN** llega a `/es/tier-lists/new`

#### Scenario: Borrar
- **WHEN** una persona borra un cuadro desde su editor
- **THEN** vuelve a `/me/games`

