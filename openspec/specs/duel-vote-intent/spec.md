# duel-vote-intent Specification

## Purpose
Voto sin sesión en un duelo: el toque guarda la intención y el voto se emite al volver con sesión, sin votar nunca sin cuenta. Origen: add-tournaments-phase1, ADR 0082.

## Requirements
### Requirement: Intención de votar al autenticarse
Cuando alguien sin sesión toca un lado de un duelo, el sitio SHALL invitarle a entrar o crear una cuenta conservando
el duelo y el lado como intención `duelo=<uuid>:<a|b>`, con la misma mecánica que las intenciones existentes (parámetro
en el login y el registro, cookie en el flujo de Google) y la prioridad más baja entre ellas. Al autenticarse SHALL
volver a la página del duelo con el lado indicado, y la página SHALL emitir el voto ya con sesión. El voto SHALL NOT
emitirse sin que la persona vuelva a ver el duelo.

#### Scenario: Registrarse para votar
- **WHEN** alguien sin cuenta toca "Sabrina Carpenter" en un duelo, crea su cuenta y termina el registro
- **THEN** vuelve a ese duelo con su voto por Sabrina emitido y ve el reparto

#### Scenario: Intención inválida
- **WHEN** la intención trae un id que no es un uuid o un lado distinto de `a` y `b`
- **THEN** se ignora y la autenticación sigue a su destino normal

#### Scenario: Duelo que ya no existe
- **WHEN** la intención apunta a un duelo inexistente
- **THEN** la persona llega a la página 404 y no se emite ningún voto

#### Scenario: Otra intención presente
- **WHEN** el login trae a la vez una intención de Lámina y una de duelo
- **THEN** gana la de Lámina, según la prioridad fija

