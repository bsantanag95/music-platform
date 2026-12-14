## Why

La fase 1 quitó el panel de temas de `/me/lists`. Quedan los problemas de la estantería que midió la auditoría del
2026-12-14 (`mockups/me-lists-2026-12/index.html`, propuesta A): la página es angosta, cada tarjeta gasta tres líneas en
datos, las fotos de artistas en círculo se mezclan con carátulas cuadradas, las listas vacías ocupan mosaicos enteros en
medio de las que tienen contenido y crear una lista la deja perdida en la grilla, sin camino para llenarla.

## What Changes

- La página pasa a `max-w-6xl`, con título más grande y cinco columnas desde `lg`. La barra vuelve a una fila en pantallas
  anchas.
- Tarjeta propia: título y menú ⋯ en la misma fila, bajo la carátula, y una sola línea de datos («4 canciones» y un ícono
  de quién la ve, con nombre accesible).
- En `/me/lists` las fotos de artistas son cuadradas. En el resto del sitio siguen redondas.
- Las listas propias vacías y no fijadas pasan a una sección «Por empezar», en filas compactas, con «Buscar álbumes»
  (artistas, canciones) hacia el buscador.
- `GET /api/me/lists` acepta `emptyLast=true`, opcional: deja las listas vacías al final. Los selectores de «Añadir a
  lista» no lo usan.
- Al crear una lista desde `/me/lists` se abre su detalle, y el detalle vacío ofrece el mismo enlace al buscador.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `lists`: orden opcional con las vacías al final, estantería de Mis listas (columnas, tarjeta, «Por empezar») y destino
  tras crear una lista.
- `community-lists`: las fotos de artistas en círculo dejan de valer para `/me/lists`.

## Impact

- `src/app/[locale]/me/lists/page.tsx`, `src/components/lists/` (`MyListsTab`, `SavedListsTab`, `ListCard`,
  `ListCoverMosaic`, `ListsSection`, `ListsToolbar`, `lists-shared`, `ListDetail`).
- `src/services/lists/lists.ts`, `src/app/api/me/lists/route.ts`, `src/lib/api/lists.ts`.
- `messages/{es,en}/lists.json`, `src/i18n/client-messages.json`.
- `docs/04-api/contracts.md`, `docs/05-features/lists-and-favorites.md`.
- Sin migraciones. La ayuda (`/help`) se revisa; no se espera cambio.
