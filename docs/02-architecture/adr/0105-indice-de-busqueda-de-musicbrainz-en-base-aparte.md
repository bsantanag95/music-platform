# ADR 0105 — Índice de búsqueda de MusicBrainz en una base aparte, desde el volcado CC0

## Estado

Aceptado (2026-12-30), fase 1 de 3: el índice se carga, se consulta y se evalúa, pero **la búsqueda de la app todavía no lo usa**. Continúa el ADR 0096, que lo
dejó como exploración. Medición y límites en `docs/03-data/musicbrainz-local-index.md`.

## Contexto

Buscar artistas y discos depende de la API de MusicBrainz: una petición por segundo para toda la instalación (ADR 0067), sin importar cuántas instancias haya.
Además, su orden no conoce la popularidad: «thriller» no da primero el de Michael Jackson.

## Decisión

- **Una base aparte y opcional** (`MB_INDEX_DATABASE_URL`). Son 3 GB que se pueden rehacer con un comando: no deben agrandar los respaldos de los datos de las
  personas. Sin la variable no hay índice y nada cambia. El cruce con el catálogo se hace por `mbid`.
- **Solo `mbdump.tar.bz2` (CC0).** El cargador rechaza las tablas de `mbdump-derived` (CC BY-NC-SA) y comprueba la suma SHA-256. Las ediciones y las fechas se
  recalculan desde las tablas centrales.
- **Carga completa y cambio de una vez.** Se arma en otro esquema y una transacción lo pone en servicio. Si algo falla, o faltan más del 5 % de las filas, sigue
  respondiendo el anterior.
- **Consulta por etapas:** igualdad, después los 200 más notorios que contienen el texto, y parecidos solo si no hubo nada.
- **Notoriedad de un disco:** `ln(1 + ediciones) × ln(1 + años distintos con edición)`. **De un artista:** la suma de `ln(ediciones)` de sus discos, así que un
  disco con una sola edición no suma. El número de discos solo desempata.
- **Un disco de un artista que se llama como la consulta y un título igual a la consulta valen lo mismo**, y decide la notoriedad. Es distinto de `coverageLevel`,
  la regla actual de Álbumes, que pone siempre primero al artista.

## Alternativas descartadas

- **Un esquema en la base principal:** mezcla datos regenerables con los de las personas.
- **Espejo completo de MusicBrainz o replicación horaria:** cientos de GB, y una licencia sin uso comercial.
- **Ediciones a secas:** 27 de 29 discos; prefiere a quien publica decenas de versiones a la vez.
- **Países distintos:** 20 de 29. Un lanzamiento digital declara decenas de países el mismo día.
- **Solo años distintos:** acierta lo mismo que la elegida (28 de 29) y es más simple, pero empata con cualquier desconocido a los discos de un solo año, que son
  el 30 % de los que tienen cinco ediciones o más.

## Consecuencias

- Un nombre nuevo tarda en aparecer hasta la siguiente carga: la fase 2 debe seguir preguntando a MusicBrainz cuando el índice no encuentra nada.
- La fase 2 tiene que conciliar las dos reglas de orden. Si Álbumes reordena con `coverageLevel` lo que da el índice, «rumours» vuelve a dar primero los discos
  de una banda llamada Rumours.
- Cada recarga descarga 7,9 GB y ocupa varios GB de trabajo. Programarla, vigilarla y calcular su costo es la fase 3.
