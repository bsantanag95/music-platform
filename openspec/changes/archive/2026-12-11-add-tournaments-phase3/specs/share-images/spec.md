## ADDED Requirements

### Requirement: Imagen Mi voto de un duelo

El sistema SHALL generar la imagen "Mi voto" de un duelo con la referencia `<duelId>.<a|b>`, en Historia (1080×1920),
Publicación (1080×1350) y Enlace: los dos lados con el elegido destacado y el título "Mi voto: <lado>". La imagen MUST NOT
incluir quién vota, el reparto ni el total de votos. Su enlace canónico MUST ser la página del duelo. Una referencia con un lado
inválido o un duelo inexistente MUST dar la imagen genérica.

#### Scenario: Historia de Mi voto
- **WHEN** se pide la imagen `duel` con referencia `<id>.a` en formato Historia
- **THEN** muestra el lado A destacado, sin nombre de usuario ni porcentajes

#### Scenario: Lado inválido
- **WHEN** la referencia es `<id>.c`
- **THEN** responde la imagen genérica
