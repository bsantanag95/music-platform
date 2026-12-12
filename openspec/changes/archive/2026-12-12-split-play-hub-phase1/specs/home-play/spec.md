## MODIFIED Requirements

### Requirement: Duelo destacado en Inicio sin sesión

Inicio sin sesión SHALL mostrar un duelo destacado, votable con un toque, debajo del hero: el más votado de los últimos 7 días o,
si no hay, el más votado de siempre. Sin cuenta, tocar un lado MUST guardar la intención de voto y llevar a entrar o registrarse
(T5): el voto se emite al volver con sesión, nunca antes. Sin duelos, la sección MUST omitirse. La sección MUST enlazar a Torneos.

#### Scenario: Votar sin cuenta desde Inicio
- **WHEN** alguien sin sesión toca un lado del duelo destacado
- **THEN** ve la invitación a entrar o registrarse con la intención de votar ese lado, y no se registra ningún voto

#### Scenario: Sin duelos
- **WHEN** no existe ningún duelo
- **THEN** Inicio sin sesión no muestra la sección
