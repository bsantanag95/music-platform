# community-tier-lists Specification

## Purpose
Pestaña «Tier lists y Tops» de Listas (`/lists/tier-lists`): las que publica la comunidad, con una destacada, filtros y accesos para armar la propia.
## Requirements
### Requirement: Pestaña Tier lists y Tops en Listas

Listas SHALL tener dos pestañas hechas de enlaces, visibles sin desplazarse: "Listas" (`/lists`, la página existente) y "Tier lists y Tops"
(`/<locale>/lists/tier-lists`), con la actual marcada con `aria-current="page"`. La página nueva MUST ser pública y tener título y descripción propios.

#### Scenario: Llegar desde Listas
- **WHEN** alguien abre `/es/lists` y toca "Tier lists y Tops"
- **THEN** llega a `/es/lists/tier-lists` y "Listas" sigue marcada en la barra general

#### Scenario: Buscar en Listas
- **WHEN** hay una búsqueda o un filtro aplicado en `/lists`
- **THEN** las pestañas siguen visibles y la búsqueda de listas no cambia

### Requirement: Listado de la comunidad

La página SHALL listar tier lists y Tops públicos, los actualizados más recientemente primero, de a 24 con `?page=`. MUST incluir solo los
públicos, visibles para moderación, de perfiles públicos y cuentas activas, sin bloqueo con quien mira, y con algo para ver: un ítem ubicado en un nivel o un puesto
ocupado (la bandeja de una tier list no se publica). Cada tarjeta MUST mostrar título, dueño, qué
incluye y una vista previa: los primeros niveles con sus carátulas para una tier list, los primeros puestos para un Top. Los datos de las tarjetas
MUST leerse por lote, sin una consulta por tarjeta.

#### Scenario: Tier list de seguidores
- **WHEN** una tier list tiene audiencia `followers`
- **THEN** no aparece, tampoco para quien la sigue

#### Scenario: Más de una página
- **WHEN** hay 30 elementos públicos
- **THEN** la primera página muestra 24 y la segunda los 6 restantes

#### Scenario: Todo en la bandeja
- **WHEN** una tier list pública todavía no ubicó nada en un nivel
- **THEN** no aparece

### Requirement: Filtros de tier lists y Tops

La página SHALL filtrar por formato (tier lists o Tops), por contenido (discos o canciones) y, con
sesión, por cuentas que se siguen. Los filtros MUST vivir en la dirección, combinarse entre sí y conservarse al paginar; un valor inválido MUST
ignorarse. Sin resultados, la página MUST ofrecer quitar los filtros.

#### Scenario: De quienes sigo
- **WHEN** alguien con sesión elige "De quienes sigo" y "Tier lists"
- **THEN** solo aparecen tier lists públicas de cuentas que sigue

#### Scenario: Sin sesión
- **WHEN** no hay sesión
- **THEN** el filtro "De quienes sigo" no se ofrece y, si viene en la dirección, se ignora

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

