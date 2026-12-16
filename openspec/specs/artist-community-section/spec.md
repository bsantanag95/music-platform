# artist-community-section Specification

## Purpose
La sección Comunidad del artista: lo que la gente vota y arma sobre él (tier de la comunidad, tier lists, duelos y torneos), en todas sus pestañas.
## Requirements
### Requirement: Sección Comunidad del artista

La página del artista SHALL mostrar, en todas sus pestañas, una sección «Comunidad» debajo del contenido de la
pestaña y antes de los comentarios. La sección SHALL contener, en este orden, el tier de la comunidad (capacidad
`artist-community-tier`), la tier list propia o la invitación a armarla, las tier lists de otras personas (capacidad
`artist-tier-lists`) y los duelos y torneos del artista (capacidad `entity-tournaments-section`). En pantallas anchas el
tier SHALL ocupar la columna principal y los demás bloques una columna a su derecha; en pantallas angostas SHALL ir todo
en una columna, en el mismo orden. La sección SHALL cargarse sin demorar el contenido de la pestaña. Si el artista no
tiene discos en su discografía, la sección SHALL mostrar solo los duelos y torneos y, si tampoco los tiene, SHALL NOT
mostrarse.

#### Scenario: En la pestaña Discografía

- **WHEN** una persona abre la discografía de Mötley Crüe
- **THEN** debajo de la discografía ve la sección «Comunidad» con el tier de la comunidad y las tier lists de la gente,
  y después los comentarios

#### Scenario: En otra pestaña

- **WHEN** una persona abre la pestaña Integrantes de Mötley Crüe
- **THEN** debajo de los integrantes ve la misma sección «Comunidad»

#### Scenario: Artista sin discos

- **WHEN** una persona abre un artista sin discos en su discografía, sin torneos ni duelos
- **THEN** la página no muestra la sección «Comunidad»

#### Scenario: Sin discos pero con duelos

- **WHEN** una persona abre un artista sin discos en su discografía que tiene un duelo
- **THEN** la sección «Comunidad» muestra solo el bloque de duelos y torneos

#### Scenario: En el teléfono

- **WHEN** una persona abre la sección en una pantalla de 390 px
- **THEN** ve el tier, su tier list, las de otras personas y los duelos en una sola columna, sin desplazamiento horizontal

