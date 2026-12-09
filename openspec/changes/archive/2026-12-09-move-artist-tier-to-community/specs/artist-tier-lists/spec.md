## MODIFIED Requirements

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
