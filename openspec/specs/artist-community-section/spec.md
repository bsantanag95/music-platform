# artist-community-section Specification

## Purpose
La sección Comunidad del artista: lo que la gente vota y arma sobre él (tier de la comunidad, tier lists), en todas sus pestañas.
## Requirements
### Requirement: Sección Comunidad del artista

La página del artista SHALL mostrar, en todas sus pestañas, una sección «Comunidad» debajo del contenido de la
pestaña y antes de los comentarios. La sección SHALL contener, en este orden, el tier de la comunidad (capacidad
`artist-community-tier`) y el estante de tier lists del artista con «Arma la tuya» (capacidad `artist-tier-lists`).
La sección SHALL cargarse sin demorar el contenido de la pestaña. Si el artista no tiene discos en su discografía, la
sección SHALL NOT mostrarse.

#### Scenario: En la pestaña Discografía

- **WHEN** una persona abre la discografía de Mötley Crüe
- **THEN** debajo de la discografía ve la sección «Comunidad» con el tier de la comunidad y las tier lists de la gente,
  y después los comentarios

#### Scenario: En otra pestaña

- **WHEN** una persona abre la pestaña Integrantes de Mötley Crüe
- **THEN** debajo de los integrantes ve la misma sección «Comunidad»

#### Scenario: Artista sin discos

- **WHEN** una persona abre un artista sin discos en su discografía
- **THEN** la página no muestra la sección «Comunidad»

