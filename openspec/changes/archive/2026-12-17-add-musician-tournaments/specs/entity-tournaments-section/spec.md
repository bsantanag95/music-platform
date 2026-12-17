## MODIFIED Requirements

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
