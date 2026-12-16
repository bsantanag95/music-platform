## MODIFIED Requirements

### Requirement: Sección Torneos en artista, disco y canción
Las páginas de disco y canción SHALL mostrar una sección "Torneos" cuando la entidad tiene palmarés, aparece en
algún torneo con página o tiene duelos. En la página del artista ese mismo contenido SHALL ir como un bloque dentro de la
sección «Comunidad» (capacidad `artist-community-section`) y SHALL NOT repetirse en una sección aparte. No SHALL
mostrarse vacía.

#### Scenario: Sin torneos ni duelos
- **WHEN** se abre un disco que no está en ningún torneo con página ni en ningún duelo
- **THEN** la página no muestra la sección "Torneos"

#### Scenario: En el artista
- **WHEN** se abre Mötley Crüe, que tiene un duelo contra Ratt
- **THEN** el duelo aparece dentro de «Comunidad» y no hay otra sección "Torneos" debajo
