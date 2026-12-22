## ADDED Requirements

### Requirement: Torneo oficial

Un `admin` (permiso `editorial.publish`) SHALL poder armar un cuadro como **torneo oficial** desde el editor de cuadros. El cuadro
SHALL ser propiedad de la cuenta curadora `@exploracion`, nacer sin publicar (audiencia `private`) y sembrarse con el orden en que se
eligieron los participantes, sin leer las valoraciones ni los favoritos de quien lo arma. Sus fuentes SHALL ser el buscador y la
discografía de un artista. Una cuenta sin ese permiso SHALL NOT poder armar un torneo oficial, y la opción SHALL NOT mostrarse.

Un torneo es oficial si su cuadro de origen es de la cuenta curadora. Un cuadro oficial SHALL NOT jugarse desde su propia página: no
guarda elecciones, no cuenta como jugada y no tiene campeón; se juega con «Arma la tuya».

#### Scenario: Un admin arma un torneo oficial
- **WHEN** un admin elige «torneo oficial» y arma un cuadro con sus participantes
- **THEN** se crea un cuadro de `@exploracion`, sin publicar, con los participantes en el orden elegido

#### Scenario: Quien no es admin no lo ve ni lo manda
- **WHEN** una cuenta sin `editorial.publish` abre el editor de cuadros o manda la opción oficial
- **THEN** no ve la opción y el servidor responde `403`

#### Scenario: Las notas del admin no siembran
- **WHEN** un admin con valoraciones arma un torneo oficial
- **THEN** la siembra es el orden elegido, no sus notas

### Requirement: Gestionar un torneo oficial

Un admin SHALL poder abrir un cuadro oficial en `/me/cards/<id>` aunque no sea suyo, ver su vista previa, cambiar el título, la siembra
y los participantes (con las mismas reglas que un cuadro propio: solo mientras nadie más lo juega) y **publicarlo** o **retirarlo**.
Publicar SHALL poner el cuadro `public` y registrar la acción; retirar SHALL volverlo `private` y registrarla, sin tocar los cuadros de
quienes ya jugaron el torneo. La audiencia de un cuadro oficial SHALL NOT cambiar por otra ruta. Una cuenta sin el permiso SHALL
recibir `404` al abrir un cuadro oficial.

#### Scenario: Publicar
- **WHEN** un admin publica un torneo oficial
- **THEN** su página existe, entra en `/tournaments` y cualquier persona con sesión puede jugarlo con «Arma la tuya»

#### Scenario: Retirar
- **WHEN** un admin retira un torneo oficial que otras personas ya jugaron
- **THEN** deja de listarse y su página deja de abrirse, y los cuadros de quienes lo jugaron no cambian

#### Scenario: Cambiar la audiencia por otra ruta
- **WHEN** se intenta cambiar la audiencia de un cuadro oficial con `PATCH /api/me/cards/[id]`
- **THEN** se rechaza con `400`

### Requirement: Insignia y lista de torneos oficiales

Un torneo oficial SHALL llevar la insignia «Oficial» en las tarjetas de `/tournaments` y en su página. `/admin` SHALL listar los
torneos oficiales con su estado (sin publicar, publicado o retirado) y un enlace para gestionarlos, solo con `editorial.publish`.

#### Scenario: Insignia
- **WHEN** una persona abre `/tournaments` y hay un torneo oficial publicado
- **THEN** su tarjeta lleva la insignia «Oficial»

#### Scenario: Lista del admin
- **WHEN** un admin abre `/admin`
- **THEN** ve los torneos oficiales sin publicar, publicados y retirados, cada uno con su enlace
