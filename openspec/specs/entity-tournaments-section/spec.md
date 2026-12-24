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

### Requirement: Lo que dicen los cuadros
La sección "Torneos" SHALL mostrar, en los torneos con página y al menos 3 jugadas en los que aparece la entidad, cuántas veces fue
campeona y finalista en los cuadros terminados de quienes los jugaron y qué porcentaje de sus cruces ganó, con el total de cuadros
terminados y de torneos. Las cifras SHALL contar los cuadros de cualquier audiencia, sin nombres, con las mismas exclusiones que el
cuadro de la comunidad. Sin cuadros terminados SHALL NOT mostrarse.

#### Scenario: Coronado en varios torneos
- **WHEN** un disco fue campeón en 5 de los 12 cuadros terminados de 2 torneos con página, algunos privados
- **THEN** su página dice que fue campeón en 5 de 12 cuadros terminados, en 2 torneos

#### Scenario: Sin cuadros terminados
- **WHEN** la entidad aparece en un torneo con página donde nadie terminó su cuadro
- **THEN** la sección no muestra ese bloque

### Requirement: Lo coronaron
La sección SHALL listar los cuadros que coronaron a la entidad y que quien mira puede ver: públicos de perfiles que puede ver, de
seguidores si sigue a su dueño, y los propios; sin cuadros ocultos por moderación, de cuentas bloqueadas en cualquier sentido o
desactivadas, ni el cuadro oficial de origen. SHALL decir cuántos ve de cuántas veces fue campeona. Un cuadro privado de otra
persona MUST NOT aparecer ni dar pistas de su dueño.

#### Scenario: Mixto
- **WHEN** un artista fue campeón en 12 cuadros y quien mira puede ver 3 de ellos
- **THEN** ve esos 3 con el usuario y el título del torneo, y «ves 3 de 12»

#### Scenario: Cuadro de seguidores
- **WHEN** Ana coronó al artista en un cuadro para seguidores
- **THEN** lo ve quien sigue a Ana y no quien no la sigue, aunque ambos ven la misma cifra

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre la página
- **THEN** solo ve los cuadros públicos de perfiles públicos

