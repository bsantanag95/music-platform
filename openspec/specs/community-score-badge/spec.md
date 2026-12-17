# community-score-badge Specification

## Purpose
Define la nota de la comunidad de 1 a 100 de un álbum o una canción: cómo se calcula a partir de las valoraciones, desde
cuántas existe, y la insignia circular que la muestra en la cabecera de su página. En qué formato se ve en los listados lo
define `community-rating-format`.
## Requirements
### Requirement: Nota de la comunidad en 1–100
El sistema SHALL calcular, para cada álbum y cada canción (grabación), una nota de la comunidad entera de 1 a 100: el
promedio de sus valoraciones, donde cada valoración aporta su puntaje detallado o, si solo tiene estrellas, el centro
de la banda de sus estrellas, redondeado al entero más cercano. La nota SHALL existir solo con al menos 5 valoraciones; con
menos SHALL ser nula. Debe ser igual para cualquier visitante, autenticado o no.

#### Scenario: Mezcla de valoraciones afinadas y sin afinar
- **WHEN** un álbum tiene 4 valoraciones de 4★ sin puntaje y 1 de 4★ con puntaje 90
- **THEN** la nota de la comunidad es 88 (cuatro centros de banda de 88 y un 90)

#### Scenario: Bajo el umbral
- **WHEN** una canción tiene 4 valoraciones
- **THEN** su nota de la comunidad es nula

#### Scenario: Solo estrellas
- **WHEN** las 5 valoraciones de un álbum son de 5★ sin puntaje
- **THEN** la nota de la comunidad es 98

### Requirement: Insignia de la nota de la comunidad
La cabecera del álbum y la de la canción SHALL mostrar la nota de la comunidad en una insignia circular arriba a la derecha de su
bloque de identidad, a la altura del título. La insignia SHALL mostrar solo el número, sin texto ni «/100», con el borde en
el color del nivel de la nota (`score-levels`). SHALL tener una etiqueta accesible con la nota sobre 100 y, al pasar el
puntero, la cantidad de valoraciones. Con la nota nula, la insignia SHALL NOT dibujarse. La franja de comunidad SHALL seguir
mostrando la media en estrellas, sin celda `/100`.

#### Scenario: Álbum con nota
- **WHEN** un álbum tiene 128 valoraciones y su nota de la comunidad es 91
- **THEN** la cabecera muestra una insignia circular con «91», con el borde del nivel Muy alto, y la franja sigue mostrando la media en estrellas

#### Scenario: Sin nota
- **WHEN** un álbum tiene 3 valoraciones
- **THEN** la cabecera no dibuja la insignia ni un guion

#### Scenario: Lectura de pantalla
- **WHEN** un lector de pantalla llega a la insignia de 91
- **THEN** anuncia «Nota de la comunidad: 91 sobre 100»

#### Scenario: Visitante anónimo
- **WHEN** una persona sin sesión abre una canción con nota 76
- **THEN** ve la misma insignia que un usuario autenticado

