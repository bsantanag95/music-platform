# community-rating-format Specification

## Purpose
TBD - created by archiving change add-community-score-toggle. Update Purpose after archive.
## Requirements
### Requirement: Nota de la comunidad en el listado de canciones del álbum
El listado de canciones de un álbum SHALL ofrecer una opción marcable «Nota de la comunidad», apagada por defecto y
recordada en el navegador. Encendida, cada pista con al menos 5 valoraciones SHALL mostrar la nota de la comunidad en el
formato elegido (estrellas o 1–100) y las demás un «–» atenuado. La opción SHALL NOT mostrarse cuando ninguna pista del
álbum llega al umbral. El formato SHALL elegirse con un selector junto a la opción, que solo aparece con la opción
encendida.

#### Scenario: Apagada por defecto
- **WHEN** una persona abre las canciones de un álbum con pistas valoradas por la comunidad
- **THEN** las pistas no muestran nota de la comunidad y la opción «Nota de la comunidad» aparece sin marcar

#### Scenario: Encendida en estrellas
- **WHEN** la persona marca la opción y el formato es estrellas
- **THEN** una pista con 12 valoraciones y media 4,3 muestra «★ 4,3» y una con 3 valoraciones muestra «–»

#### Scenario: Encendida en 1–100
- **WHEN** la persona elige el formato 1–100
- **THEN** una pista con nota de la comunidad 88 muestra la insignia circular con «88», sin «/100»

#### Scenario: Ninguna pista llega al umbral
- **WHEN** ninguna pista del álbum tiene 5 valoraciones
- **THEN** no se muestra la opción

### Requirement: Formato de la media en la discografía del artista
La tabla de la discografía SHALL permitir mostrar la columna «Media» en estrellas o en 1–100 con un selector, sin añadir
columnas; el formato por defecto SHALL ser estrellas. La media que acompaña a cada disco en la grilla SHALL seguir el mismo
formato. Con el formato 1–100, ordenar por «Media» SHALL ordenar por la nota de la comunidad. La cantidad de valoraciones
y el umbral de 5 no cambian. El formato SHALL ser el mismo que el del listado de canciones y recordarse en el navegador.

#### Scenario: Cambio de formato sin columna nueva
- **WHEN** la persona cambia el formato a 1–100 en la discografía de un artista
- **THEN** la columna «Media» muestra la insignia con la nota de cada disco y la tabla conserva el mismo número de columnas

#### Scenario: Disco sin umbral
- **WHEN** un disco tiene 4 valoraciones
- **THEN** su fila muestra «—» en cualquiera de los dos formatos

#### Scenario: Formato compartido
- **WHEN** la persona eligió 1–100 en la discografía y abre después el listado de canciones de un álbum
- **THEN** el selector del listado de canciones ya está en 1–100

