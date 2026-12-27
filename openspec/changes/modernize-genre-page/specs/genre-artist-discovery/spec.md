## MODIFIED Requirements

### Requirement: Disco destacado del artista en el género

La tarjeta de artista SHALL mostrar, cuando exista, un **disco destacado**: entre los álbumes del artista como principal, de categoría estudio o single/EP, que son del género o de sus
subgéneros, el de mayor media de estrellas con al menos 3 valoraciones; si ninguno llega, uno ganador de un premio o incluido en un salón de la fama; si no, el más popular con
alguna actividad de la comunidad; y si no, el **más antiguo** con año conocido. En cada caso SHALL preferir los de estudio sobre los single/EP. SHALL mostrar su título y año y
enlazarlo. Sin álbum elegible la tarjeta SHALL NOT mostrar el bloque.

#### Scenario: Con comunidad suficiente

- **WHEN** un artista tiene dos álbumes del género, uno con media 4,5 sobre 3 valoraciones y otro más reciente sin valoraciones
- **THEN** el disco destacado es el de media 4,5

#### Scenario: Premiado

- **WHEN** ningún álbum llega a 3 valoraciones y uno está en el Salón de la Fama del Grammy
- **THEN** el disco destacado es ese

#### Scenario: Sin valoraciones, premios ni actividad

- **WHEN** ningún álbum del artista en el género tiene valoraciones, premios ni actividad
- **THEN** el disco destacado es el de estudio más antiguo, nunca el más reciente por serlo

#### Scenario: Estudio antes que single

- **WHEN** ningún álbum tiene valoraciones, premios ni actividad y el más antiguo del artista es un single
- **THEN** el disco destacado es el álbum de estudio más antiguo

#### Scenario: Sin álbum elegible

- **WHEN** los únicos álbumes del artista en el género son recopilaciones o directos
- **THEN** la tarjeta no muestra disco destacado
