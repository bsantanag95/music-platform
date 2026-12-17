# entity-tournaments-section Specification

## Purpose
Duelos y torneos en las páginas de artista (dentro de Comunidad), disco y canción (sección «Torneos»): en cuántos torneos aparece, su palmarés en los cuadros de la comunidad (campeón, finalista) y sus duelos con el reparto solo para quien votó.
## Requirements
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

### Requirement: Palmarés
El palmarés SHALL listar los torneos con página y al menos 3 jugadas en los que la entidad es campeona o finalista de la
comunidad, con el título del torneo y su número de jugadas, del más jugado al menos jugado, y SHALL decir en cuántos
torneos con página aparece en total. Un torneo de músicos SHALL decir su instrumento.

#### Scenario: Campeón de la comunidad
- **WHEN** OK Computer gana el cuadro de la comunidad de un torneo público con 8 jugadas
- **THEN** su página muestra "Campeón" con el título del torneo y "8 jugadas"

#### Scenario: Torneo con pocas jugadas
- **WHEN** un disco gana un torneo de 2 jugadas
- **THEN** ese torneo no aparece en su palmarés

#### Scenario: Campeón de guitarristas
- **WHEN** Brian May gana el cuadro de la comunidad de un torneo público de guitarristas con 5 jugadas
- **THEN** su página muestra "Campeón", el título del torneo y que es de guitarristas

### Requirement: Duelos de la entidad
La sección SHALL listar los duelos de la entidad, los más votados primero, con el rival, el total de votos y "Vota ahora"
si quien mira no votó. El reparto SHALL verse solo en los duelos en que quien mira votó, como en la página del duelo.

#### Scenario: Duelo no votado
- **WHEN** alguien abre un artista con un duelo de 40 votos en el que no votó
- **THEN** ve el rival, "40 votos" y "Vota ahora", sin porcentajes

