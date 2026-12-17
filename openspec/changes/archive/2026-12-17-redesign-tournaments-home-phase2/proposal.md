## Why

La portada de Torneos muestra hasta 12 fichas de texto por formato y, para ver más, hay que entrar a cada vista y pasar páginas. No se puede
buscar un artista, ver qué cierra pronto ni saber cuántos torneos hay. Con decenas de torneos, encontrar uno es cuestión de suerte.

Dirección elegida: mockup D · Combinada (`mockups/tournaments-2026-12/d-combinada.html`). Esta es la fase 2 de 2: la lista. La portada con la
tanda de duelos y el cuadro destacado se hizo en `redesign-tournaments-home-phase1`.

## What Changes

- Los estantes de la portada se reemplazan por **una sola lista** con los cuatro formatos, en filas con dos miniaturas, formato, cierre y
  participación. Las cuatro vistas (En vivo, Cuadros, Enfrentamientos, Ligas) usan la misma lista, ya limitada a su formato.
- **Búsqueda** por título o por participante. Buscar un artista encuentra también los torneos de sus discos y canciones.
- **Filtros** por estado (Abiertos, Próximos, Terminados, Todos), por lo que compite y por género, y **orden** por cierre, actividad o novedad.
- Las pestañas muestran **cuántos** hay de cada formato con los filtros puestos, y los conservan al cambiar de una a otra.
- Las ligas terminadas se pueden encontrar; hoy desaparecen de los listados.
- Con poco contenido, los filtros no se muestran.
- Las fotos de artista de la lista llevan su autor y licencia.

Fuera de alcance: recomendaciones, guardar búsquedas, elegir destacados a mano y cambios en la zona destacada más allá de que la tanda conserve
su lugar al filtrar.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `play-hub`: la portada y las vistas usan una lista común con búsqueda, filtros, orden y contadores.
- `live-tournament-page`: en `/live` los terminados se ven al elegir ese estado.
- `league-page`: la portada usa la lista común y las ligas terminadas se pueden encontrar.

## Impact

- **Servidor:** un servicio nuevo reúne los cuatro formatos. Reemplaza los listados paginados y los conteos de `play.ts`, `duels.ts`, `live.ts` y
  `leagues.ts` donde ya nadie los use.
- **Interfaz:** `/tournaments`, `/tournaments/brackets`, `/live`, `/duels` y `/leagues`. Inicio y Mis juegos conservan sus fichas.
- **Direcciones:** las cinco se mantienen; `?type=` y `?page=` siguen funcionando. `/live` pasa a abrir solo con los abiertos.
- **Base de datos:** sin migración prevista. Si la medición de la tarea 1.4 no cumple, una migración aditiva.
- **API pública y dependencias:** sin cambios.
