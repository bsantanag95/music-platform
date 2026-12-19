# game-editors Specification

## Purpose
Un editor de alta propio por juego (cuadro, tier list y Top), con dirección en inglés, y las direcciones anteriores de `/me/cards` como redirecciones temporales. Origen: separate-game-editors, ADR 0092.
## Requirements
### Requirement: Un editor independiente por juego
Cuadro, tier list y Top SHALL tener cada uno su propia página de alta, con sesión y en inglés: `/<locale>/brackets/new`,
`/<locale>/tier-lists/new` y `/<locale>/tops/new`. Cada página SHALL mostrar solo el formulario de su juego, con su título, su descripción y un
enlace de vuelta, sin los formularios de los otros. Tier list y Top SHALL volver a Mis juegos; el cuadro, como el torneo en vivo y la liga, a Torneos y a su
vista de cuadros. Sin sesión SHALL llevar a entrar.

#### Scenario: Un solo formulario
- **WHEN** alguien con sesión abre `/es/tier-lists/new`
- **THEN** ve el formulario de tier list y ningún otro

#### Scenario: Volver desde el cuadro
- **WHEN** alguien con sesión abre `/es/brackets/new`
- **THEN** la ruta enlaza a Torneos y a Cuadros

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión abre `/es/brackets/new`
- **THEN** es redirigido al inicio de sesión

### Requirement: Arma la tuya en cada editor
Cada editor SHALL aceptar `?from=<id>` con el identificador de una Lámina que la persona puede ver y que es de su tipo, y abrir su formulario
inspirado en ella (los mismos ítems, formato o participantes que ya definían las altas). Un `from` inválido, de otro tipo, privado o
inexistente SHALL ignorarse sin revelar nada de la Lámina. `/me/cards?desde=<id>` SHALL seguir aceptándose y SHALL redirigir de forma
temporal al editor del tipo de esa Lámina con `?from=<id>`; si no es visible, al editor de Top sin parámetro.

#### Scenario: Desde una tier list ajena
- **WHEN** alguien abre `/es/me/cards?desde=<id>` de una tier list pública de otra persona
- **THEN** llega a `/es/tier-lists/new?from=<id>` con la fuente "Como la de @usuario" elegida

#### Scenario: Desde un cuadro ajeno
- **WHEN** alguien abre `/es/brackets/new?from=<id>` de un cuadro público
- **THEN** ve la invitación a jugar ese torneo con el botón de «Arma la tuya»

#### Scenario: Lámina que ya no se ve
- **WHEN** `from` es un identificador válido de una Lámina privada o inexistente
- **THEN** el editor se ve como sin parámetro y no se revela nada de ella

### Requirement: Direcciones anteriores
`/me/cards?nueva=cuadro|tier|top` SHALL redirigir de forma temporal, conservando el idioma, a `/brackets/new`, `/tier-lists/new` y `/tops/new`.
`/me/cards` sin `nueva` ni `desde` válidos SHALL redirigir a `/me/games`. `/me/cards/<id>` SHALL NOT cambiar.

#### Scenario: Enlace guardado
- **WHEN** alguien con sesión abre `/es/me/cards?nueva=cuadro`
- **THEN** llega a `/es/brackets/new`

#### Scenario: Sin parámetros
- **WHEN** alguien con sesión abre `/es/me/cards`
- **THEN** llega a `/es/me/games`

