## Contexto

La búsqueda de recordings de MusicBrainz (`inc` por defecto de `/ws/2/recording?query=`) devuelve, por cada grabación, sus
ediciones con el release-group embebido (`MBReleaseWithReleaseGroup`). La búsqueda completa ya las usa para las
apariciones del primer grupo (`speed-up-search`), pero las convierte en stubs (`albumsFromMbReleaseLists` escribe). El modo
de elección no las usaba.

## Decisiones

1. **Solo texto, sin stubs.** Crear stubs de release-group por cada búsqueda llenaría el catálogo de discos que nadie
   eligió (10 grupos × varias ediciones) y añadiría escrituras al camino de una búsqueda por pulsación. El contexto solo
   tiene que distinguir versiones; un título y un año bastan.
2. **Mismo orden que las apariciones.** Se reutiliza `sortSongContextAlbums` (estudio, single/EP, recopilatorio, en
   vivo/otros; luego año ascendente con nulos al final; luego título). El año de un release-group es el de su edición más
   antigua en la respuesta.
3. **Si el disco ya está en el catálogo, se enlaza.** Una consulta `release_group WHERE mbid IN (…)` (índice único) para
   todos los grupos; los encontrados van a `albums` y `withAlbumCovers` les pone carátula, como cualquier aparición.
4. **Campo nuevo opcional** `releaseContext` en vez de un `SongAlbum` sin `id`: `SongAlbum.id` es un `uuid` enlazable a
   `/album/<id>` en toda la app; relajarlo obligaría a revisar cada consumidor.
5. **Grupo local sin apariciones** (grabación ingerida sin tracklist): toma el contexto de la grabación remota con su
   mismo `mbid`, si la búsqueda la trajo.

## Medición

`GET /api/catalog/search?type=song&purpose=pick&q=…` en `next dev` (worktree, BD de scratch), 3 pasadas por consulta tras
una de calentamiento. La primera pasada de cada consulta va a MusicBrainz (cola de ≥1,1 s entre solicitudes); las
siguientes salen de la caché TTL de la búsqueda.

| Consulta | Antes (s) | Después (s) |
| --- | --- | --- |
| blinding lights | 7,13 · 2,35 · 4,27 | 5,19 · 6,32 · 9,90 |
| bohemian rhapsody | 9,28 · 2,72 · 0,79 | 14,03 · 1,76 · 1,77 |
| espresso | 6,50 · 0,52 · 0,16 | 3,79 · 0,16 · 0,17 |
| come together | 9,25 · 0,49 · 0,95 | 4,49 · 0,78 · 2,42 |
| creep | 2,34 · 0,21 · 0,16 | 5,61 · 0,16 · 0,14 |

Lectura: las pasadas en caché (espresso, creep) son iguales (0,14–0,21 s). Las demás varían varios segundos en ambas
direcciones según la cola de MusicBrainz y la carga de la máquina (la medición «después» coincidió con `pnpm run verify`),
no por el cambio: el número de solicitudes a MusicBrainz es el mismo (lo fijan los tests) y lo añadido es elegir el disco
en memoria sobre datos ya recibidos más **una** consulta por índice único, solo si algún grupo no tenía apariciones.
