# artist-tier-lists Specification

## Purpose
Tier lists públicas de la gente sobre un artista: cuándo una tier list pertenece a un artista, quién la ve, el estante en su página, la página completa y «Arma la tuya» con o sin sesión (ADR 0079).
## Requirements
### Requirement: Tier lists de un artista

Una tier list (`user_list.kind = 'tier'`) SHALL considerarse «de un artista» cuando tiene al menos un ítem ubicado en
un nivel y todos sus ítems ubicados tienen a ese artista como crédito principal (`credit.role = 'primary'`, sobre el
disco o sobre la canción según el tipo de la tier list). Los ítems de la bandeja (sin nivel) SHALL NOT contar. La
regla SHALL evaluarse en cada consulta a partir de los ítems, sin guardar el artista en la tier list, para cubrir
igual las armadas desde la discografía, desde un disco, desde una lista o a mano. Una tier list de canciones de un
artista SHALL contar como suya igual que una de discos.

#### Scenario: Armada desde la discografía

- **WHEN** Ana armó una tier list desde la discografía de Metallica y ubicó 9 discos de Metallica
- **THEN** es una tier list de Metallica

#### Scenario: Mezcla de artistas

- **WHEN** una tier list tiene 8 discos de Metallica y 1 de Megadeth ubicados
- **THEN** no es una tier list de Metallica ni de Megadeth

#### Scenario: Solo bandeja

- **WHEN** una tier list tiene discos de Metallica solo en la bandeja y ninguno ubicado
- **THEN** no es una tier list de ningún artista

#### Scenario: Colaboración

- **WHEN** una tier list ubica un disco acreditado a Metallica y Lou Reed como artistas principales, junto a discos de Metallica
- **THEN** es una tier list de Metallica

### Requirement: Visibilidad de las tier lists de un artista

Las tier lists de un artista que ve otra persona SHALL cumplir las mismas condiciones que las listas públicas del
descubrimiento: audiencia `public`, `moderation_status = 'visible'`, sin retiro oficial, dueño con cuenta activa y
perfil público, y sin bloqueo en ninguna dirección entre quien mira y el dueño. Las tier lists de audiencia
seguidores o privadas SHALL NOT aparecer, ni siquiera a sus seguidores. La bandeja de cada tier list SHALL NOT
mostrarse.

#### Scenario: Perfil privado

- **WHEN** el dueño de una tier list pública de Metallica tiene el perfil privado
- **THEN** la tier list no aparece en la página de Metallica

#### Scenario: Bloqueo

- **WHEN** quien mira bloqueó al dueño de una tier list de Metallica, o fue bloqueado por él
- **THEN** esa tier list no aparece para quien mira

#### Scenario: Ocultada por moderación

- **WHEN** una tier list de Metallica fue ocultada por moderación
- **THEN** no aparece en la página de Metallica

### Requirement: Estante de tier lists en la discografía

La sección «Comunidad» del artista (capacidad `artist-community-section`) SHALL mostrar, debajo del tier de la comunidad,
un estante «Tier lists de <artista>»
con hasta 6 tier lists del artista, de la actualizada más recientemente a la más antigua, y la cantidad total.
Cada tarjeta SHALL mostrar el nombre de usuario y el avatar del dueño, el título, si es de discos o de canciones, la
cantidad de ítems ubicados y una vista previa de los primeros tres niveles con ítems (la letra del nivel con su color
y hasta 4 carátulas por nivel), y SHALL llevar a la página pública de la tier list. Con más de 6, la sección SHALL
enlazar a la página completa. Sin ninguna, la sección SHALL mostrar un texto que invite a armar la primera, junto a
«Arma la tuya»; si quien mira ya tiene una tier list de ese artista que no cuenta para el estante (sin ítems ubicados o
no visible para otros), el texto SHALL decir que todavía no hay tier lists públicas y que la suya aparece ahí cuando
tenga algo ubicado y sea pública, en lugar de invitarla a ser la primera. El estante SHALL verse en todas las pestañas del artista, como el resto de la sección, y SHALL
cargarse sin demorar el contenido de la pestaña.

#### Scenario: Con tier lists

- **WHEN** Metallica tiene 9 tier lists visibles para quien mira
- **THEN** la sección muestra las 6 más recientes, la cantidad 9 y el enlace a ver todas

#### Scenario: Sin tier lists

- **WHEN** Metallica no tiene tier lists visibles para quien mira
- **THEN** la sección invita a armar la primera y muestra «Arma la tuya»

#### Scenario: Sin tier lists públicas, con una propia

- **WHEN** quien mira armó una tier list de Metallica con todo en la bandeja y nadie más tiene una visible
- **THEN** la sección dice que todavía no hay tier lists públicas y que la suya aparece ahí cuando tenga algo ubicado y
  sea pública, junto a «Ver la tuya»

#### Scenario: Abrir una tier list

- **WHEN** una persona toca la tarjeta de la tier list de Ana
- **THEN** abre `/users/ana/cards/<id>`

### Requirement: Página de tier lists de un artista

La ruta `/artist/<id>/tier-lists` SHALL listar todas las tier lists del artista visibles para quien mira, con las
mismas tarjetas y el mismo orden que el estante, paginadas de a 24, con un enlace de vuelta a la discografía del
artista. Para un artista sin tier lists SHALL mostrar el mismo texto e invitación del estante vacío. Un identificador
de artista inexistente SHALL responder 404.

#### Scenario: Segunda página

- **WHEN** un artista tiene 30 tier lists y una persona abre la página 2
- **THEN** ve las 6 más antiguas

#### Scenario: Artista inexistente

- **WHEN** alguien abre `/artist/<id>/tier-lists` con un id que no existe
- **THEN** la respuesta es 404

### Requirement: Arma la tuya desde el artista

La acción «Arma la tuya» del estante y de la página de tier lists SHALL, con sesión, crear
en un toque una tier list privada de discos prellenada desde la discografía de ese artista según las notas propias
(el mismo comportamiento del botón «Armar tier list» de la discografía propia) y abrir su editor. Si quien mira ya
tiene al menos una tier list de ese artista (con cualquier audiencia y contando también los ítems de la bandeja, porque
una recién armada desde una discografía sin notas está toda ahí), la acción SHALL cambiar a «Ver la tuya» y
llevar a su editor de la más reciente, sin crear otra. Sin sesión, la acción SHALL invitar a crear una cuenta y
SHALL volver a la página del artista después de registrarse o iniciar sesión.

#### Scenario: Con sesión, sin tier list propia

- **WHEN** un usuario sin tier list de Metallica toca «Arma la tuya» en la página de Metallica
- **THEN** se crea una tier list privada con los discos de Metallica en el nivel de su nota y se abre su editor

#### Scenario: Ya tiene una

- **WHEN** un usuario que ya armó una tier list privada de Metallica abre la página de Metallica
- **THEN** ve «Ver la tuya», que abre el editor de esa tier list

#### Scenario: Sin sesión

- **WHEN** una persona sin sesión toca «Arma la tuya» y crea una cuenta
- **THEN** termina de vuelta en la página de Metallica

