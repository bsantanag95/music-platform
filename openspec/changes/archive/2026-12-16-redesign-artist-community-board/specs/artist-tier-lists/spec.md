## MODIFIED Requirements

### Requirement: Estante de tier lists en la discografía

La sección «Comunidad» del artista (capacidad `artist-community-section`) SHALL mostrar las tier lists de otras personas
sobre ese artista: hasta 3, de la actualizada más recientemente a la más antigua, sin incluir las de quien mira. Cada una
SHALL mostrar el avatar y el nombre del dueño, el título, si es de discos o de canciones, la cantidad de ítems ubicados y
hasta 3 carátulas de sus primeros niveles, y SHALL llevar a la página pública de la tier list. Con más de 3, el bloque
SHALL enlazar a la página completa. Sin ninguna, el bloque SHALL NOT mostrarse. SHALL verse en todas las pestañas del
artista, como el resto de la sección, y SHALL cargarse sin demorar el contenido de la pestaña.

#### Scenario: Con tier lists

- **WHEN** Metallica tiene 9 tier lists de otras personas visibles para quien mira
- **THEN** la sección muestra las 3 más recientes y el enlace a ver todas

#### Scenario: Sin tier lists

- **WHEN** Metallica no tiene tier lists visibles para quien mira
- **THEN** el bloque de otras personas no aparece y la sección conserva la invitación a armar la propia

#### Scenario: Sin tier lists públicas, con una propia

- **WHEN** quien mira armó la única tier list pública de Metallica
- **THEN** la ve en su propio bloque y el de otras personas no aparece

#### Scenario: Abrir una tier list

- **WHEN** una persona toca la tier list de Ana
- **THEN** abre `/users/ana/cards/<id>`

### Requirement: Arma la tuya desde el artista

La sección «Comunidad» y la página de tier lists SHALL ofrecer la acción de armar la tier list propia. Con sesión, SHALL
crear en un toque una tier list privada de discos prellenada desde la discografía de ese artista según las notas propias
(el mismo comportamiento del botón «Armar tier list» de la discografía propia) y abrir su editor. Si quien mira ya tiene
al menos una tier list de ese artista (con cualquier audiencia y contando también los ítems de la bandeja, porque una
recién armada desde una discografía sin notas está toda ahí), la acción SHALL llevar al editor de la más reciente, sin
crear otra. En la sección «Comunidad», con una tier list propia el bloque SHALL decir quién puede verla y, si tiene ítems
ubicados, SHALL mostrar sus primeros tres niveles; si no tiene ninguno ubicado, SHALL decir que sus discos siguen sin
nivel y ofrecer ubicarlos. Sin sesión, la acción SHALL invitar a crear una cuenta y SHALL volver a la página del artista
después de registrarse o iniciar sesión.

#### Scenario: Con sesión, sin tier list propia

- **WHEN** un usuario sin tier list de Metallica toca la acción de armarla en la página de Metallica
- **THEN** se crea una tier list privada con los discos de Metallica en el nivel de su nota y se abre su editor

#### Scenario: Ya tiene una

- **WHEN** un usuario que ya armó una tier list privada de Metallica con 9 discos ubicados abre la página de Metallica
- **THEN** ve sus primeros tres niveles, que solo él la ve y un enlace que abre el editor de esa tier list

#### Scenario: Tiene una sin ubicar

- **WHEN** un usuario tiene una tier list de Sabrina Carpenter con sus 9 discos en la bandeja
- **THEN** la sección dice que siguen sin nivel y ofrece «Ubicar los discos», que abre su editor

#### Scenario: Sin sesión

- **WHEN** una persona sin sesión toca la acción de armar la suya y crea una cuenta
- **THEN** termina de vuelta en la sección Comunidad de la página de Metallica
