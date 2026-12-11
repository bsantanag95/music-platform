# profile-tournaments Specification

## Purpose
Los cuadros de una persona en su perfil, según la audiencia de cada uno, con su campeón o «En juego» y el enlace a su torneo.
## Requirements
### Requirement: Torneos en el perfil
El perfil SHALL mostrar los cuadros de la persona que quien mira puede ver según su audiencia (los que armó y los que
jugó con "Arma la tuya"), con su título, su campeón (o "En juego") y el enlace al torneo cuando tiene página. Un perfil
privado o un cuadro "Solo yo" no SHALL mostrarse a quien no puede verlo. Sin cuadros visibles, la sección no SHALL
mostrarse.

#### Scenario: Cuadro público
- **WHEN** alguien abre el perfil público de Ana, que tiene un cuadro público completo
- **THEN** ve el cuadro con su campeón y el enlace a su torneo

#### Scenario: Cuadro para seguidores
- **WHEN** alguien que no sigue a Ana abre su perfil y Ana tiene un cuadro solo para seguidores
- **THEN** no ve ese cuadro

