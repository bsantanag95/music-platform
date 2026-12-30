## 1. Base y esquema

- [x] 1.1 `src/db/mb-index.ts`: cliente opcional con pool propio, tiempos límite y cierre en el drenaje (D1)
- [x] 1.2 SQL del esquema del índice (tablas, `search_key`, metadatos) y test que compara `search_key` con la migración (D4, D5)
- [x] 1.3 Guarda: el cargador rechaza la base principal, la de scratch y la de carga

## 2. Cargador

- [x] 2.1 Comprobar SHA-256 y rechazar tablas derivadas (D2)
- [x] 2.2 Leer las tablas del `.tar.bz2` por la salida estándar hacia `COPY`, con `lbzip2` si está (D3)
- [x] 2.3 Señales, tablas reducidas, país por jerarquía de áreas, índices y `ANALYZE`
- [x] 2.4 Comprobaciones, cambio de esquema en una transacción, candado y limpieza de restos
- [x] 2.5 Volcado sintético mínimo y smoke test en el CI: carga, cambio, carga fallida, dos a la vez y consulta

## 3. Consulta

- [x] 3.1 Artistas por etapas, con alias, total acotado y páginas (D6, D8)
- [x] 3.2 Discos por título y por artista con título en cualquier orden
- [x] 3.3 Tests unitarios de la forma de la respuesta y de las etapas

## 4. Volcado real

- [x] 4.1 Bajar `mbdump.tar.bz2` (7,9 GB; solo con el permiso de la persona dueña) y cargarlo en `music_platform_mbindex`
- [x] 4.2 Evaluación versionada (D9) y comparación de señales de orden (D7)
- [x] 4.3 Tiempos en la primera pasada (no en frío, ver D9) y con 20 consultas a la vez; `EXPLAIN` de las lentas

## 5. Cierre

- [x] 5.1 ADR nuevo y documentos de `proposal.md`, con los resultados
- [x] 5.2 `pnpm run verify`, build y smoke test nuevo contra scratch
- [x] 5.3 Volcado descargado: se conserva hasta la Fase 2 por si hay que recargar; se borra solo con el permiso de la persona dueña
