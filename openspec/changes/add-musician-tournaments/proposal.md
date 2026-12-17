## Why

Un cuadro de artistas ya admite personas, así que hoy se puede enfrentar a Jimmy Page con Brian May. Pero nada dice que la pregunta es «¿quién es el
mejor guitarrista?»: el título es genérico, cada músico se busca de memoria y no se ve en qué bandas toca. Es una de las discusiones más clásicas de la
música y el catálogo ya guarda los instrumentos que hacen falta: 547 guitarristas, 308 bateristas y 358 bajistas con ese dato en sus bandas.

## What Changes

- **«Músicos» como cuarta opción al armar un cuadro**, junto a artistas, discos y canciones. El instrumento es obligatorio: guitarra, bajo, batería,
  teclados o voz.
- **El instrumento es parte del torneo** y no cambia. Dave Grohl como baterista y Dave Grohl como guitarrista son dos torneos distintos.
- **Sugerencias por instrumento** a partir de las formaciones y los músicos de apoyo del catálogo, con las bandas donde lo toca cada uno. Ayudan, pero no
  limitan: el buscador permite agregar a cualquier músico, aunque falte el dato.
- **Solo personas:** un grupo no entra en un cuadro de músicos.
- **Las notas de artista no cuentan:** ni siembran el cuadro ni resuelven cruces, porque valorar a un artista no dice cómo toca. La siembra es el orden en
  que se eligieron.
- **El instrumento se ve donde se ve el torneo:** juego, página, lista de Torneos (con filtro «Músicos»), palmarés, Juegos e imágenes para compartir.
- **Fotos:** al crear el cuadro se busca en segundo plano la ficha de quien no tiene foto. Sin foto con licencia libre se siguen viendo las iniciales.

Fuera de esta fase: tier lists de músicos (fase 2), ligas, torneos en vivo y enfrentamientos directos con instrumento, y entradas como «Mejores
guitarristas» desde una banda o un género. Los cuadros de artistas no cambian.

## Capabilities

### New Capabilities

- `musician-tournaments`: instrumentos, quién puede participar, sugerencias, bandas de cada músico y fotos.

### Modified Capabilities

- `bracket-laminas`: armar, sembrar y resolver un cuadro de músicos.
- `tournaments`: el instrumento forma parte del torneo.
- `tournament-page`: título generado con el instrumento.
- `play-hub`: filtro «Músicos» en la lista de torneos.
- `entity-tournaments-section`: el palmarés dice en qué instrumento.

## Impact

- **Base:** migración `0120` con `tournament.instrument` (nulo salvo en torneos de músicos) y su `CHECK`; `src/db/schema.ts` y `sql-model.md`.
- **Servicios:** `src/services/laminas/brackets.ts`, `src/services/tournaments/{tournaments,listing}.ts`, `src/services/play/{play,my-games}.ts`,
  `src/services/share/targets/` y un servicio nuevo de sugerencias en `src/services/catalog/`.
- **API:** `instrument` en la creación y el detalle del cuadro (aditivo) y `GET /api/catalog/musicians`; `docs/04-api/contracts.md`.
- **UI:** `BracketCreateForm`, caras del cuadro y del juego, página del torneo, filas y filtros de Torneos.
- **Textos y docs:** `messages/{es,en}`, Ayuda y su fecha, `tournaments.md`, `feature-map.md`, `business-rules.md` y un ADR.
- Sin dependencias nuevas.
