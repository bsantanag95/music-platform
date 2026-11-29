## Why

La auditoría de `/activity` (2026-11-28, mockups en `mockups/activity-2026-11/`) encontró que en el teléfono el contexto llega al final:
por debajo de 1024 px el riel va después de la lista, así que «Con más conversación esta semana» aparece debajo de «Cargar más», donde casi
nadie llega. La tarjeta de invitación del riel repite, con otro texto, la acción de la cabecera que sumó la Fase 1. Las Fases 1 y 2
(`redesign-activity-phase1` y `-phase2`, archivadas) resolvieron el marco, la cabecera, los chips y el peso de las filas. Esta es la Fase 3,
la última, de la dirección «B · Pulso»: el contexto.

## What Changes

- **«Con más conversación» dentro del feed en el teléfono:** por debajo de `lg`, el módulo deja el final del riel y aparece como una tira
  horizontal de carátulas después de la cuarta fila de la lista (o al final, si hay menos). Usa los mismos datos, reglas y umbral de cifra.
  Desde `lg` sigue en el riel.
- **Invitación dentro del feed, sin sesión y solo en el teléfono:** una tarjeta compacta después de la octava fila (o al final). En
  escritorio no aparece: ahí está la del riel.
- **Tarjeta del riel con beneficios (sin sesión):** «Súmate a la conversación» con tres beneficios verificables: valorar con estrellas o de
  1 a 100, escribir reseñas y comentar discos, seguir a otras personas. Con sesión, «Sigue a más gente» no cambia.
- `FeedActivityList` gana un opt-in para intercalar bloques entre filas (`interludes`), que solo usa `/activity`.

### Goals

- Que el contexto de la comunidad se vea mientras se lee, también en el teléfono.
- Una sola invitación por zona: cabecera arriba, y riel en escritorio o tarjeta en el feed en el teléfono.

### Non-Goals

- Avatares de quienes conversan sobre cada disco: descartado. La regla vigente esconde la cifra por debajo de 5 personas para no delatar
  quiénes son, y los avatares harían justo eso.
- Cambiar el servicio `listTrendingConversations`, sus reglas o su caché.
- `/me/feed`, Inicio y otras superficies de `FeedActivityList`.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `community-activity`: «Riel de contexto» cambia su ubicación por debajo de 1024 px (la conversación entra en el feed y la invitación sin
  sesión también) y la tarjeta sin sesión pasa a listar sus beneficios.

## Impact

`src/components/activity/ActivityContextRail.tsx` (módulos ocultos por debajo de `lg` cuando van en el feed, tarjeta con beneficios);
componente nuevo para la tira y la tarjeta compacta (`src/components/activity/`); `src/app/[locale]/activity/page.tsx` (arma los bloques);
`ActivityTabs` y `CommunityActivitySection` (los pasan); `src/components/feed/FeedActivityList.tsx` (`interludes`); mensajes
`messages/{es,en}/feed.json` (título y beneficios de la invitación); `client-messages.json` si cambia el uso en cliente; tests;
`docs/05-features/activity-feed.md`. Sin API, esquema, dependencias ni cambios en las páginas informativas: los beneficios describen
funciones que la Ayuda ya cubre.
