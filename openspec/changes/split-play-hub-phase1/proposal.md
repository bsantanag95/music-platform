## Why

`/play` reúne dos cosas distintas: competir y votar (torneos, enfrentamientos, ligas, en vivo) y ordenar el gusto propio (tier lists y
Tops). Apila cinco estantes de 12 elementos sin "ver todos": lo que no entra ahí no se alcanza desde el hub. "Jugar" tampoco dice qué hay
dentro. La dirección la eligió el usuario el 2026-12-12 sobre una maqueta: "Torneos" en el header, las tier lists en Listas con una pestaña
propia y "Mis juegos" en el menú.

Es la fase 1 de 3 (design, D7). Incluye la mudanza de las tier lists en el mismo cambio: si el hub las perdiera antes de que Listas las
reciba, quedarían sin una página pública.

## What Changes

- **"Torneos" reemplaza a "Jugar"** en la barra general. El hub pasa de `/play` a `/tournaments`; `/play` redirige de forma permanente.
- **Portada de Torneos:** un torneo en vivo y el duelo del momento arriba; debajo, estantes de cuadros, enfrentamientos y ligas con
  "Ver todos". Salen las tier lists y los Tops.
- **Una vista por tipo**, unidas por las mismas pestañas: Cuadros (`/tournaments/brackets`), En vivo (`/live`), Enfrentamientos (`/duels`) y
  Ligas (`/leagues`). Cada una tiene listado completo paginado y filtro por artistas, discos o canciones.
- **Un solo "Crear"** con las cuatro opciones explicadas, en lugar de cinco botones.
- **Listas con dos pestañas:** "Listas" (la página de hoy) y "Tier lists y Tops" (`/lists/tier-lists`), con una tier list destacada, el
  acceso para armar la propia, el listado paginado de la comunidad y filtros.
- **Crear lleva al formulario elegido:** `/me/cards` acepta qué se quiere armar y muestra solo ese formulario primero.

Fuera de esta fase: "Mis juegos" (fase 2) y los estantes de Inicio (fase 3). Hasta entonces el menú sigue diciendo "Láminas" e Inicio
conserva "Para jugar", con sus enlaces a Torneos.

## Capabilities

### New Capabilities
- `community-tier-lists`: la pestaña "Tier lists y Tops" de Listas.

### Modified Capabilities
- `play-hub`: la página pasa a ser Torneos, con portada, vistas por tipo y un solo "Crear".
- `cross-view-navigation`: "Torneos" en la barra general.
- `home-play`: el duelo destacado enlaza a Torneos.
- `league-page`, `live-tournament-page`: sus estantes y altas cuelgan de Torneos.

## Impact

- Páginas: `/tournaments`, `/tournaments/brackets`, `/duels`, `/leagues`, `/live`, `/lists/tier-lists` (nuevas); `/play` (redirección);
  `/lists`, `/me/cards` y las migas de ligas y en vivo.
- Servicios: `play.ts`, `duels.ts`, `leagues.ts`, `live.ts` (página, total y filtro) y un listado de tier lists y Tops de la comunidad que
  reutiliza las tarjetas de `artist-tier-lists`.
- Sin migración, sin rutas de API nuevas y sin dependencias nuevas.
- Textos es/en, Ayuda, `client-messages.json`, E2E F9, F11 y F12, smoke `play`.
