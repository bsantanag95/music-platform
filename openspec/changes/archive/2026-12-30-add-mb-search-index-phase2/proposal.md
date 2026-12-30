## Why

La fase 1 (ADR 0105) dejó un índice propio con todos los artistas y discos de MusicBrainz que acierta 50 de 50 artistas y 28 de 29 discos, pero la app no lo usa.
Buscar sigue esperando turno en la cola de MusicBrainz: una petición cada 1,1 s para toda la instalación, con un tope de 4 s (ADR 0096).

Esta es la Fase 2 de tres: **la búsqueda de Artistas y Álbumes consulta el índice, y MusicBrainz queda para lo que el índice no resuelve**.

Medido el 2026-12-30 antes de proponer:

- **Conectarlo tal cual lo estropearía.** Si la búsqueda reordena con sus reglas de hoy la página del índice, los discos bajan de 28 a 15 de 29 y los artistas de 50
  a 46 de 50.
- **En frío no es siempre rápido.** Tras unas horas sin uso, la mediana es 33 ms, pero «war» y «time» tardaron 2 s la primera vez y 0,5 s la segunda.
- **Palabra común con década:** de 0,4 a 7,7 s.

## What Changes

- **Artistas y Álbumes consultan el índice** en la búsqueda por texto y en sus filtros rápidos (Solista o Grupo, tipo de disco, década). Sin turno de MusicBrainz.
- **MusicBrainz responde cuando** el índice no está configurado, falla, tarda demasiado, no encuentra el nombre, o la búsqueda es avanzada con otros criterios.
- **Una sola regla de orden** cuando responde el índice, que conserva los aciertos medidos. La actividad en la plataforma sigue mandando dentro de cada nivel.
- **Enlace «Buscar también en MusicBrainz»** al final de los resultados: el índice no conoce lo añadido desde la última carga.
- **El índice se prepara para el frío:** primero busca entre los discos notorios, y solo si faltan resultados, en el resto.
- **«Más de 200»** en lugar de una cifra exacta cuando el índice corta la lista.
- **Métrica** de qué fuente respondió y por qué, y textos de Fuentes de datos al día.

### Fase siguiente

- **Fase 3 — operación:** recarga semanal, medida de antigüedad con su alerta, y costo y pasos en el plan de despliegue. Hasta entonces el índice se carga a mano y
  la variable no debería activarse en producción.

### Non-Goals

- **Canciones.** Su búsqueda gasta un turno en reconocer al artista; pasarlo al índice cambia cómo se interpreta la consulta y merece su propia medición.
- **Erratas y apodos** («bjrok», «black album»): siguen como en la fase 1.
- **Sugerencias mientras se escribe:** siguen saliendo solo del catálogo propio.
- **Búsqueda avanzada** por ciudad, inicio, estado, artista o coincidencia exacta: sigue en MusicBrainz.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `catalog-search`: fuente de Artistas y Álbumes, presupuesto de MusicBrainz, total acotado y enlace a MusicBrainz.
- `search-query-matching`: niveles y notoriedad en Álbumes cuando responde el índice.
- `search-scopes`: qué fuente permite redirigir al artista único.
- `musicbrainz-search-index`: filtros rápidos, búsqueda por etapas de notoriedad y tiempo máximo.

## Impact

- **Código:** `src/services/catalog/search/{artists,albums}.ts`, un módulo nuevo que elige la fuente, `src/services/musicbrainz-index/`, `src/db/mb-index.ts`,
  `scripts/mb-index/sql/build.sql`, `/search` y «Cargar más».
- **API:** `GET /api/catalog/search` suma `source` y `totalCapped` a la respuesta de Artistas y Álbumes, y acepta `source`. `contracts.md` y el manifiesto.
- **Sin la variable** `MB_INDEX_DATABASE_URL` nada cambia: es el caso del CI, los E2E y quien no cargue el índice.
- **Base principal:** sin migraciones. El índice sí hay que recargarlo.
- **Documentos:** ADR nuevo, `musicbrainz-local-index.md`, `contracts.md`, `observability.md`, `load-testing.md`, y Fuentes de datos en los dos idiomas.
