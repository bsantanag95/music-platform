## MODIFIED Requirements

### Requirement: Destacada y acceso para armar

En la primera página, con filtros o sin ellos, la página SHALL destacar una tier list: de las visibles actualizadas en los últimos 30 días, la que ubicó más
ítems y, en empate, la más reciente. MUST seguir también en el listado, para que
quitar los filtros nunca muestre menos que aplicarlos, y MUST NOT presentarse como la más vista. Cambiar un filtro MUST NOT mover la página. A su lado MUST invitar a armar una
tier list o un Top; con sesión lleva a su editor (`/tier-lists/new` o `/tops/new`), y sin ella, a entrar. Sin destacada, la invitación ocupa todo el ancho.

#### Scenario: Sin tier lists recientes
- **WHEN** ninguna tier list pública se actualizó en los últimos 30 días
- **THEN** no hay destacada y la invitación sigue visible

#### Scenario: Ir y volver de un filtro
- **WHEN** alguien elige "Discos" y vuelve a "Discos y canciones"
- **THEN** la destacada y la invitación siguen arriba, los filtros quedan donde estaban en la pantalla y el listado incluye la destacada

#### Scenario: Armar la propia
- **WHEN** alguien con sesión toca "Arma tu tier list"
- **THEN** llega a `/tier-lists/new` con el formulario de tier list
