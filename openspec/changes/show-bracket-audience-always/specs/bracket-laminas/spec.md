## MODIFIED Requirements

### Requirement: Compartir y elegir quién ve el cuadro
La página del cuadro SHALL permitir elegir quién lo ve en todo momento, también sin terminar, y SHALL ofrecer compartir solo cuando está
completo. Cambiar la audiencia SHALL exigir guardarla de forma explícita, y compartir SHALL NOT cambiarla.

#### Scenario: Sin terminar y privado
- **WHEN** el dueño abre un cuadro privado a medias
- **THEN** ve «Quién lo ve» con «Solo yo» elegido y no ve opciones de compartir

#### Scenario: Abrirlo a medias
- **WHEN** el dueño de un cuadro privado a medias elige «Seguidores» y guarda
- **THEN** el cuadro queda visible para sus seguidores, aunque no esté terminado

#### Scenario: Publicar al terminar
- **WHEN** el dueño de un cuadro completo elige que lo vean todos y guarda
- **THEN** el cuadro queda público y puede abrir su página

#### Scenario: Volver a empezar un cuadro público
- **WHEN** el dueño vuelve a empezar un cuadro público
- **THEN** la página avisa que otros lo ven y permite dejarlo solo para él
