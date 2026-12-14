## ADDED Requirements

### Requirement: Torneos en vivo y ligas en el feed
Crear un torneo en vivo o una liga SHALL generar una única entrada (`kind: "game"`) en el feed de los seguidores de quien lo
creó, con su tipo, título, fecha de creación y enlace a su página. Las rondas, jornadas, temporadas y resultados SHALL NOT
generar ni actualizar entradas. Lo oculto por moderación y lo de personas con un bloqueo en cualquier dirección SHALL NOT
aparecer. Los enfrentamientos, sueltos o de una liga o torneo, SHALL NOT generar entradas. `GET /api/me/feed` SHALL aceptar
`kind=game`, y `/me/feed` SHALL ofrecer el filtro «Torneos».

#### Scenario: Torneo en vivo nuevo
- **WHEN** alguien que sigo crea un torneo en vivo
- **THEN** veo en el feed que abrió un torneo en vivo, con enlace para ir a votar

#### Scenario: Temporada nueva de una liga
- **WHEN** empieza otra temporada de una liga
- **THEN** la liga conserva su única entrada, con la fecha en que se creó

#### Scenario: Oculto por moderación
- **WHEN** se oculta una liga
- **THEN** deja de aparecer en el feed

#### Scenario: Enfrentamiento suelto
- **WHEN** alguien que sigo crea un enfrentamiento
- **THEN** no aparece ninguna entrada en el feed

## MODIFIED Requirements

### Requirement: Lámina en el feed
Una Lámina nueva con al menos un ítem SHALL entrar al feed de sus seguidores como una lista nueva, con su audiencia y las mismas exclusiones: privada,
oculta por moderación o de alguien bloqueado no SHALL aparecer. La entrada SHALL enlazar a la página de la Lámina y
nombrar su tipo (tier list, Top o cuadro).

#### Scenario: Lámina pública
- **WHEN** una persona publica un Top 5 con ítems
- **THEN** sus seguidores ven la entrada en el feed

#### Scenario: Lámina privada
- **WHEN** una persona crea una Lámina privada
- **THEN** no entra al feed

#### Scenario: El texto nombra el tipo
- **WHEN** una persona publica una tier list
- **THEN** sus seguidores leen que publicó una tier list, no «una Lámina»
