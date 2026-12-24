## ADDED Requirements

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
