## Why

Quien arma una tier list, un Top, un cuadro, un torneo en vivo o una liga no lo ve en la pestaña «Tú» de `/activity`. La
comunidad tampoco ve las Láminas públicas en «Recientes», y los torneos en vivo y las ligas, que necesitan votos, no se
anuncian ni a los seguidores de quien los crea. `docs/05-features/sharing.md` ya tenía pendientes las tier lists en la actividad.

## What Changes

- **«Tú»:** suma las listas, tier lists, Tops y cuadros propios, también los privados (con su audiencia a la vista), y los
  torneos en vivo y ligas que la persona creó.
- **«Recientes»:** suma las tier lists, los Tops y los cuadros **públicos** de perfiles públicos, con su chip de filtro
  («Tier lists y tops»). Las listas normales siguen fuera: tienen su propia página en `/lists`.
- **«Siguiendo» y `/me/feed`:** suman una entrada cuando alguien que sigues crea un torneo en vivo o una liga, con su filtro
  («Torneos»).
- **Textos por tipo:** «Publicó una tier list» en vez de «Publicó una Lámina»; en «Tú», «Armó una tier list».
- **Sin cambios:** el Diario (solo escuchas), los enfrentamientos sueltos (siguen en «Mis juegos»), las notificaciones y lo que
  muestra Inicio en el bloque de la comunidad.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `community-activity`: las fuentes «Recientes» y «Tú» y los chips suman los tipos nuevos.
- `activity-feed`: torneos en vivo y ligas como entradas; textos por tipo de Lámina.

## Impact

- **Servicios:** `src/services/activity/community-activity.ts`, `src/services/home/home.ts` (`listMyRecentActivity`),
  `src/services/feed/feed.ts`.
- **API (aditivo):** `GET /api/activity/recent` acepta `kind=list`; `GET /api/me/feed` acepta `kind=game`; entradas `list` con
  `laminaKind` y `kind: "game"` nuevo. `GET /api/me/recent-activity` suma `list` y `game`.
- **UI:** `FeedActivityList`, chips de `/activity` y `/me/feed`, mensajes es/en.
- **Inicio:** `AuthenticatedHome` y `AnonymousHome` piden solo los tipos que ya muestran.
- **Docs:** `contracts.md`, `activity-feed.md`, `sharing.md`, `tournaments.md`, feature map; Ayuda y Privacidad con su fecha.
- **Base de datos:** sin migración; bastan los índices existentes. Sin dependencias nuevas.
