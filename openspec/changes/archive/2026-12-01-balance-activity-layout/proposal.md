## Why

Después del rediseño de `/activity` (fases 1–3, archivadas), la página se ve cargada a la izquierda en escritorio. El feed tiene un tope
de 768 px dentro de un marco de 1312 px. Además, con sesión, el riel queda vacío cuando la persona sigue a 3 o más usuarios y nadie
conversó esta semana sobre ningún disco: «Sigue a más gente» no aplica y no hay conversación que mostrar. A 1440 px queda vacía toda la
mitad derecha (captura del usuario, 2026-11-29).

## What Changes

- **Riel nunca vacío con sesión:** módulo nuevo «Gente que sigues», con hasta 6 de las personas que sigues (avatar y nombre, enlace al
  perfil), cuántas son y un enlace a su actividad (`/activity?tab=following`). Aparece cuando sigues a 3 o más; con menos sigue «Sigue a
  más gente». Usa `listFeedAuthors`, que la página ya pide, así que no suma consultas.
- **Ancho repartido:** el feed pasa de 768 a 832 px (`max-w-[52rem]`) y el riel de 300 a 360 px desde `xl`. Las líneas de lectura no se
  estiran, porque reseñas y comentarios ya limitan su ancho a 60 caracteres.
- Por debajo de `lg`, con sesión, el riel sigue después de la lista con «Gente que sigues» o «Sigue a más gente».

### Goals

- Que la página no se vea cargada a la izquierda a 1440 px, con o sin datos de conversación.

### Non-Goals

- Recuperar la columna izquierda de filtros y fechas (descartada en la fase 1).
- Ordenar a las personas por actividad reciente: haría falta una consulta nueva. El orden es el de `listFeedAuthors` (alfabético).
- Sin sesión, el riel no cambia: siempre tiene la invitación.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `community-activity`: el «Riel de contexto» suma «Gente que sigues» con sesión, para que nunca quede vacío.

## Impact

`src/components/activity/ActivityContextRail.tsx` (módulo nuevo), `src/app/[locale]/activity/page.tsx` (columnas y datos al riel),
`messages/{es,en}/feed.json`, tests del riel y de la página, `docs/05-features/activity-feed.md`. Sin API, esquema ni dependencias.
