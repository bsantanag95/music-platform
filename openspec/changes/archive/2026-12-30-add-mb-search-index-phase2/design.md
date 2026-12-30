## Context

- `searchArtists` y `searchAlbums` mezclan coincidencias locales con una página de MusicBrainz, guardan como stub lo que se muestra y ordenan con `rank.ts`:
  nivel → actividad → explorado → notoriedad → cacheado → orden de MusicBrainz.
- La página pinta primero lo local y recibe el resto por streaming. «Cargar más» pide la página siguiente por la API.
- El índice ya devuelve `MBArtistSearchItem` y `MBReleaseGroupSearchItem`, así que stubs, créditos y filas no cambian.

## Goals / Non-Goals

**Goals:** que buscar un artista o un disco no espere turno de MusicBrainz, sin perder los aciertos medidos ni empeorar nada cuando el índice falta o falla.

**Non-Goals:** los de `proposal.md`.

## Decisions

### D1. Un módulo elige la fuente

`src/services/catalog/search/remote-source.ts` recibe la consulta y los filtros y devuelve la página, su fuente, el total y, si vino del índice, el nivel y la
notoriedad de cada fila. `searchArtists` y `searchAlbums` dejan de llamar a `musicbrainz` directamente. Pregunta al índice si:

- hay `MB_INDEX_DATABASE_URL`;
- hay texto (con dos caracteres o más);
- los filtros son solo los rápidos: Solista o Grupo, categorías y década;
- la consulta no lleva separador («Artista - Título») ni pide `source=musicbrainz`.

En cualquier otro caso, MusicBrainz, exactamente como hoy.

### D2. Cuándo se pasa a MusicBrainz

- **El índice falla o supera 1 s:** se corta y se pregunta a MusicBrainz. Hoy el corte está en 2 s; bajarlo limita el peor caso a 1 s más los 4 s del ADR 0096.
- **No encuentra el nombre** (ni igual ni contenido): puede ser algo nuevo. Se pregunta a MusicBrainz y, si tampoco trae nada o falla, se muestran los
  parecidos del índice.
- **Sí encuentra:** no se pregunta. Es el ahorro que se busca.

Un corte por saturación no debe castigar a cada búsqueda siguiente con 1 s perdido: tras 3 fallos seguidos, el índice se salta 30 s.

### D3. Lo nuevo con nombre conocido

Un disco de esta semana que se llama como otro no aparece, y la regla anterior no lo detecta porque sí hubo coincidencias. Lo cubren dos cosas: las filas
locales, que incluyen el calendario de lanzamientos ya mostrado, y un enlace **«¿No aparece? Buscar también en MusicBrainz»** al final de la lista, que repite la
búsqueda con `source=musicbrainz`. Gasta un turno solo cuando alguien lo pide.

**Descartado:** preguntar siempre a MusicBrainz en segundo plano. Gasta el mismo turno que hoy y no libera la cola.

### D4. Orden cuando responde el índice

- El índice informa su **nivel** y su **notoriedad**; la búsqueda no los recalcula. Hoy los perdería: «rem» entra por su alias y `matchTier` lo degrada, y
  `coverageLevel` pone los discos de la banda Rumours sobre el de Fleetwood Mac.
- Las filas locales se clasifican con **la misma función** y toman nivel y notoriedad de los candidatos del índice. Una fila local que no está entre
  ellos es menos notoria que los 200 que sí, así que contarla sin notoriedad no cambia el orden.
- Después sigue `rank.ts`: actividad, notoriedad, cacheado. **«Artista explorado» deja de contar en Álbumes** (cambio durante la implementación): suplía la
  falta de una notoriedad fiable, y con el índice ponía «Ten» de Y&T antes que el de Pearl Jam solo porque alguien abrió la página de Y&T. Un disco con actividad en la plataforma sigue delante de uno más famoso del
  mismo nivel: es una regla vigente.
- Con MusicBrainz como fuente, el orden de hoy no se toca. La regla nueva necesita la notoriedad de todas las filas, y ahí no la hay.

### D5. Páginas y total

- El índice reúne como mucho 200 candidatos por etapa. Al llegar al tope, la respuesta lleva `totalCapped: true` y la página dice «Más de 200».
- La cifra se redondea hacia abajo: con pocos notorios se dice «más de 40».
- La respuesta informa `source`, y «Cargar más» lo devuelve: una lista empezada en el índice no sigue en MusicBrainz, porque sus páginas no encajan. Si el
  índice falla a mitad, «Cargar más» muestra su error de siempre con Reintentar.
- **Se pierde** paginar miles de homónimos. Para eso está el enlace de D3.

### D6. Redirección al artista único

El índice conoce a todos los homónimos, no solo los 25 de la primera página, así que informa cuántos nombres exactos hay y la redirección usa esa cifra. Los
alias no cuentan: buscar «pink floyd» abre a Pink Floyd aunque otro artista lo tenga de alias.

### D7. Que el frío no se note

La causa medida es leer miles de filas dispersas para quedarse con 200. El 86 % de los discos tiene una sola edición y casi nunca llega a la primera página.

- La tabla ya se guarda de más a menos notoria. Se suma un índice de trigramas **parcial**, solo sobre los discos con dos ediciones o más.
- Se busca primero ahí. Solo si no se llenan los 200, se busca en el resto. Una palabra común se resuelve en la parte pequeña; una rara tiene pocas filas en las dos.
- Década y tipo de disco se aplican dentro de cada etapa. Con un filtro, el resto solo se recorre si lo notorio no llena una página; con dos, solo si no hay
  nada. La respuesta lo avisa con `totalCapped`.
- Si ya hay algo que mostrar, el resto tiene 400 ms. El corte lo pone la base (`SET LOCAL statement_timeout`): `query.cancel()` de postgres.js abre otra
  conexión cuyo error no se puede capturar, y tumbó el proceso durante las pruebas.
- **Meta:** en frío, ninguna de las 15 palabras de prueba por encima de 1 s y p95 de 500 ms. Si no se alcanza, los filtros se quedan en MusicBrainz y se informa.
- Lo mismo para artistas y alias: la medición lo pidió («war» en frío pasaba de 1 s). Notorio es `signal >= 0.5`, el 8 %.

### D8. Observabilidad

Contador `catalog_search_source_total{type, source, reason}` con valores acotados: `index`, y en MusicBrainz `not_configured`, `criteria`, `not_found`,
`timeout`, `error`, `requested`, `paused`. Un fallo del índice se registra con `log.warn` sin el texto buscado.

### D9. Comprobación

- La evaluación de la fase 1 corre también **a través de `searchArtists` y `searchAlbums`**, con las filas ya guardadas por una búsqueda anterior: es donde se
  perdían los aciertos. Mínimo: 49 de 50 y 27 de 29.
- Se añade una **lista nueva de 30 consultas**, escrita antes de medir y sin usarla para ajustar: la actual ya se usó y es optimista.
- Smoke test con el volcado mínimo: cada motivo de paso a MusicBrainz, la redirección y «Cargar más».
- Carga: 30 usuarios como en el ADR 0096, con y sin índice. Meta: p95 de la búsqueda completa por debajo de 1 s (hoy, 3,5 a 4 s).

## Risks / Trade-offs

- **El índice envejece** hasta la fase 3 → el enlace a MusicBrainz, y no activarlo en producción antes de esa fase.
- **Más escrituras de stubs:** cada búsqueda guarda hasta 25, igual que hoy, pero ahora sin el freno de la cola → se mide su efecto en la prueba de carga.
- **Dos órdenes según la fuente:** la misma consulta puede ordenarse distinto si el índice falla → aceptado; la alternativa era cambiar el orden sin tener el dato.
- **Memoria de la base del índice en producción:** los tiempos en frío dependen de ella → se mide en la fase 3 con el plan real.

## Migration Plan

Recargar el índice (el SQL cambia) y definir la variable. Para deshacer: quitar la variable.

## Open Questions

Ninguna que bloquee.
