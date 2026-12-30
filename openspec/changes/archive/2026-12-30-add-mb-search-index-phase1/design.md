## Context

- `searchArtists` y `searchAlbums` (`src/services/catalog/search/`) combinan coincidencias locales con **una página remota** de MusicBrainz, guardan como
  stub solo lo que se muestra (25 por página) y ordenan con `rank.ts`. En álbumes, `popularity` ya es el número de ediciones que trae la API.
- El estudio dejó cinco puntos abiertos: dónde vive el índice, cómo se recarga, la normalización, la señal de orden y el encaje con la búsqueda.

## Goals / Non-Goals

**Goals:** un índice que se construye con un comando, se consulta en milisegundos y tiene su calidad medida, sin ningún efecto en la app.

**Non-Goals:** los de `proposal.md`.

## Decisions

### D1. Base aparte con `MB_INDEX_DATABASE_URL`

- Es un dato derivado y reconstruible: no debe agrandar los respaldos ni el historial de restauración de la base principal, que en Neon se cobra. Recargar
  reescribe unos 2 GB cada vez.
- No hace falta ningún `JOIN` con el catálogo: el cruce se hace por `mbid`, como hoy con la API.
- La variable ausente es el interruptor: CI, E2E, scratch y desarrollo no cambian.
- **Alternativa descartada:** un esquema en la base principal. Ahorra una conexión, pero mezcla 2 GB regenerables con datos de personas.
- El pool es propio y pequeño (5) y con `statement_timeout` corto (2 s): el índice nunca debe retener una petición.

### D2. Solo `mbdump.tar.bz2` (CC0)

- El cargador comprueba el SHA-256 publicado y **rechaza** un archivo que contenga tablas de `mbdump-derived`, por código y no solo por documentación.
- El número de ediciones y el año se recalculan desde `release`, `release_country` y `release_unknown_country`.
- La descarga no la hace el script en esta fase: recibe la ruta del archivo.

### D3. Lectura sin extraer y cambio de una vez

- `tar` entrega por la salida estándar solo las tablas pedidas y el script las pasa a `COPY`. Se evita dejar en disco las tablas extraídas. Si hay
  `lbzip2`, lo usa.
- Se carga en el esquema `mb_index_next`: tablas crudas, señales, tablas reducidas, índices y `ANALYZE`. Las crudas se borran al terminar.
- Antes de publicar se comprueban mínimos: filas de cada tabla y no menos del 95 % de las del índice en servicio. Después, una sola transacción renombra
  los esquemas. Un fallo en cualquier punto deja el índice anterior en servicio.
- Un candado (`pg_advisory_lock`) impide dos cargas a la vez.
- Una tabla `mb_index_meta` guarda la fecha del volcado, la de la carga y las filas. Es lo que leerá la alerta de la Fase 3.

### D4. Columnas

- **Artistas:** mbid, nombre, tipo, país (ISO), lugar de inicio, fechas de inicio y fin, terminado, aclaración, clave de búsqueda, discos y señal.
- **Alias:** mbid del artista y clave. Solo los distintos del nombre.
- **Discos:** mbid, título, tipo primario y secundarios, fecha, crédito (mbid, nombre y unión de cada artista, en JSON), clave, ediciones y señal.
- El país se resuelve subiendo por la jerarquía de áreas cuando el área del artista es una ciudad o región. Se compara con la API en la evaluación.

### D5. Misma normalización que el catálogo

- La clave se calcula al cargar con `search_key`, la función de las migraciones 0050 y 0051, copiada en el SQL del índice. Un test compara las dos
  definiciones para que no se separen.
- La consulta se normaliza en TypeScript con `normalizeSearchText`, como el resto de la búsqueda. Así «jesse & joy» coincide.

### D6. Consulta por etapas

1. Igualdad por btree en nombre y alias.
2. «Contiene» sobre el índice de trigramas, con tres letras o más, limitado a los 200 de más señal.
3. Parecido (umbral 0,45) solo si no hubo nada.

Dentro de la etapa, el nivel es el de `matchTier`. Los discos aceptan además artista y título en cualquier orden («kiss destroyer»), que el estudio no
midió: se busca el artista en un extremo y el título en el resto, como `edgeSplits`.

### D7. Señal de orden

- Se comparan sobre la evaluación tres candidatas: logaritmo de ediciones, países distintos y años distintos con edición. Gana la que más acierte en
  discos **sin** bajar de 49 de 50 en artistas. Si empatan, la más simple.
- Una coincidencia exacta de poca señal no debe ganar siempre: «dark side of the moon» tiene que dar el de Pink Floyd. Se prueba quitar el artículo
  inicial de la clave como segunda igualdad.
- **Resultado (2026-12-30).** Discos: `ln(1 + ediciones) × ln(1 + años)`, 28 de 29. «Solo años» empata y es más simple, pero no distingue a los discos de un solo
  año, el 30 % de los que tienen cinco ediciones o más: por eso no se sigue aquí la regla del empate. Artistas: suma de `ln(ediciones)`, 50 de 50.
- **Cambio sobre D6:** cuando la consulta es el nombre completo de un artista, sus discos comparten nivel con los títulos iguales. Con `coverageLevel` tal cual
  los discos se quedaban en 16 de 29.

### D8. Forma de la respuesta

`MBArtistSearchItem` y `MBReleaseGroupSearchItem`, los tipos que ya consume la búsqueda, con total y desplazamiento. El total cuenta los
candidatos reunidos, como mucho 200 por etapa, para no recorrer miles de filas con una palabra común. Los stubs se siguen creando al mostrar la página: son 25 como mucho, igual que hoy, y mantienen el
contrato, que exige un `id` local. El estudio proponía crearlos al abrir la ficha; no hace falta.

### D9. Evaluación

- `scripts/mb-index/eval/`: 50 consultas de artistas, 29 de discos y 16 de erratas, más un grupo nuevo de artista con título. Las listas del estudio no se
  guardaron: estas se rehicieron con su tamaño y todas las que nombra el informe, y lo esperado (por nombre, no por mbid) se escribió antes de cargar.
  Por eso el 49/50 y el 27/29 son un mínimo, no una comparación consulta a consulta.
  Las respuestas de MusicBrainz ya medidas se citan; no se vuelve a consultar su API.
- Informa aciertos (primero y entre tres) y tiempos p50/p95, en la primera pasada y con 20 consultas a la vez, que el estudio no midió. En frío de verdad no se
  midió: había que reiniciar un Postgres que usaban otras tareas.
- No va en el CI: necesita el índice real. En el CI va un volcado sintético mínimo que recorre carga, cambio y consulta.

## Risks / Trade-offs

- **Los nombres tardan hasta una recarga en aparecer** → en la Fase 2, MusicBrainz responde cuando el índice no encuentra nada.
- **mbids fusionados** entre recargas → abrir la ficha los resuelve en MusicBrainz, como hoy con los del catálogo.
- **Cambio de formato del volcado** → el cargador comprueba el número de columnas y falla antes de publicar.
- **Windows y Linux**: `tar` no es el mismo → se prueba la lectura en ambos con el volcado mínimo.
- **Otra base que pagar** → unos 3 GB en servicio (medido) y varios más durante la recarga. El costo se calcula en la Fase 3 con el plan de Neon elegido.

## Migration Plan

Nada que migrar. Para deshacer: quitar `MB_INDEX_DATABASE_URL` y borrar la base del índice.

## Open Questions

- Si la señal elegida no supera los 27 aciertos de 29 del estudio, se documenta y se decide con la persona dueña antes de la Fase 2.
