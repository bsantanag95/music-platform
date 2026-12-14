## Why

El menú de usuario dice "Láminas" y lleva a una página que empieza por tres formularios de alta y deja lo propio al final. No muestra los torneos
en vivo, las ligas ni los enfrentamientos que la persona creó, que hoy solo se encuentran buscándolos en Torneos, y no dice qué quedó a medias. Es
la fase 2 de la reorganización aprobada el 2026-12-12 (la 1, `split-play-hub-phase1`, ya está en producción).

## What Changes

- Página nueva **Mis juegos** (`/me/games`): todo lo que la persona armó o creó, con pestañas Todo, Cuadros, Tier lists y Tops, Ligas, En vivo y
  Enfrentamientos, lo más reciente primero, de a 24.
- Cada tarjeta dice el estado real ("Faltan 6 cruces", "2 en la bandeja", "Semifinal, cierra el domingo", "139 votos"), quién la ve y la acción que
  toca: seguir armando, o ver y compartir.
- Arriba de "Todo", un aviso con lo último que quedó a medias y un botón para seguir.
- El acceso del menú pasa de "Láminas" a **"Juegos"** (la página se titula "Mis juegos"): la spec del menú prohíbe los posesivos, como en
  "Conciertos" → "Mis conciertos".
- `/me/cards` queda solo para crear (`?nueva=`, `?desde=`); sin esos parámetros lleva a `/me/games`. Los editores `/me/cards/<id>`, las páginas
  públicas y los enlaces ya compartidos no cambian.
- **Tu año en discos** y las **discografías para compartir** pasan a Progreso, al pie de la pestaña Discografías.

Fuera de esta fase: los estantes de Inicio y los cruces entre juegos (fase 3); listar lo que la persona solo votó.

## Capabilities

### New Capabilities

- `my-games`: página Mis juegos, sus pestañas, tarjetas, estado, aviso de lo pendiente y accesos para crear.

### Modified Capabilities

- `cross-view-navigation`: "Juegos" reemplaza a "Láminas" en el menú de usuario.
- `progress-hub`: resúmenes para compartir en la pestaña Discografías.
- `bracket-laminas`, `tier-laminas`, `top-laminas`: las Láminas propias se listan en `/me/games`.
- `discography-laminas`, `year-laminas`: sus entradas pasan de `/me/cards` a Progreso.
- `play-hub`: con sesión, Torneos enlaza a Mis juegos.

## Impact

- Código: `src/app/[locale]/me/games/`, `/me/cards` y `/me/progress`; servicio nuevo `src/services/play/my-games.ts`; `user-menu-items.ts`;
  `CreateMenu`; los "← Láminas" y el destino al borrar de los tres editores; mensajes es/en.
- Sin migración, sin API nueva y sin dependencias: `league.owner_id`, `live_tournament.owner_id` y `duel.created_by` ya existen y tienen índice.
- Documentos: `tournaments.md`, `sharing.md`, `feature-map.md`, `smoke-tests.md`, Ayuda (es/en) y su fecha.
