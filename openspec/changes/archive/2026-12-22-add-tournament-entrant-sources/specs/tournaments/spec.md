## ADDED Requirements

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
