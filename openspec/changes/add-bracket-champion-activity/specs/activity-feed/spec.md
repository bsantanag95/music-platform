## MODIFIED Requirements

### Requirement: Lámina en el feed
Una Lámina nueva con al menos un ítem, o un cuadro con campeón, SHALL entrar al feed de sus seguidores como una lista nueva, con su audiencia y las mismas exclusiones: privada,
oculta por moderación o de alguien bloqueado no SHALL aparecer. La entrada SHALL enlazar a la página de la Lámina y
nombrar su tipo (tier list, Top o cuadro). La de un cuadro SHALL decir que coronó a su campeón y SHALL aparecer
solo cuando el cuadro tiene campeón, también en la actividad propia; volver a empezar lo retira.

#### Scenario: Lámina pública
- **WHEN** una persona publica un Top 5 con ítems
- **THEN** sus seguidores ven la entrada en el feed

#### Scenario: Lámina privada
- **WHEN** una persona crea una Lámina privada
- **THEN** no entra al feed

#### Scenario: El texto nombra el tipo
- **WHEN** una persona publica una tier list
- **THEN** sus seguidores leen que publicó una tier list, no «una Lámina»

#### Scenario: Cuadro terminado
- **WHEN** una persona publica un cuadro y elige a su campeón
- **THEN** sus seguidores leen que coronó a ese campeón, con enlace al cuadro

#### Scenario: Cuadro sin campeón
- **WHEN** una persona arma un cuadro público pero no lo termina
- **THEN** no entra al feed hasta que tenga campeón

#### Scenario: Volver a empezar
- **WHEN** quien terminó un cuadro vuelve a empezar y borra sus elecciones
- **THEN** la entrada deja de aparecer
