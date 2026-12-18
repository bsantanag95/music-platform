## MODIFIED Requirements

### Requirement: Dirección de las altas

Las altas de cuadro, tier list y Top SHALL tener cada una su editor propio (`/brackets/new`, `/tier-lists/new`, `/tops/new`; capability
`game-editors`) y los accesos de Mis juegos SHALL llevar a ellos. `/me/cards` SHALL conservarse solo como redirección temporal: `?nueva=` y
`?desde=<id>` válidos llevan al editor que corresponde y, sin ninguno de los dos, a `/me/games`, conservando el idioma. `/me/cards/<id>` MUST NOT
cambiar. Los editores MUST volver a Mis juegos desde su enlace de vuelta y al borrar.

#### Scenario: Dirección anterior
- **WHEN** alguien con sesión abre `/es/me/cards`
- **THEN** llega a `/es/me/games`

#### Scenario: Intención conservada
- **WHEN** alguien se registra desde "Arma la tuya" y llega a `/es/me/cards?desde=<id>`
- **THEN** pasa directo al editor de ese tipo, sin pasar por Mis juegos

#### Scenario: Intención que ya no se ve
- **WHEN** `desde` es un identificador válido de una Lámina privada o inexistente
- **THEN** llega al editor de Top sin parámetros y no se revela nada de ella

#### Scenario: Acceso desde Mis juegos
- **WHEN** alguien toca «Tier list» entre los accesos para crear
- **THEN** llega a `/es/tier-lists/new`

#### Scenario: Borrar
- **WHEN** una persona borra un cuadro desde su editor
- **THEN** vuelve a `/me/games`
