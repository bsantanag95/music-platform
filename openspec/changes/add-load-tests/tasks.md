## 1. Base dedicada

- [x] 1.1 `scripts/load/db.ts`: crear `music_platform_loadtest` desde `LOAD_DATABASE_URL` si no existe, aplicar migraciones con el runner de `src/db/migrate.ts` y vaciarla con `--reset`; abortar si el nombre no contiene `loadtest`
- [x] 1.2 Test unitario de la guarda de nombre (acepta `…loadtest…`, rechaza scratch, la real y una URL sin base)

## 2. Siembra sintética

- [x] 2.1 `scripts/load/seed.ts`: PRNG con semilla (`LOAD_SEED`), tamaños `s` y `m` (`LOAD_SCALE`), nombres legibles y buscables
- [x] 2.2 Catálogo por lotes: artistas, discos con su lista de canciones y canciones, marcados como sincronizados; MBID `10ad0000-…`
- [x] 2.3 Personas `load_*` con contraseña de prueba, valoraciones, favoritos, diario, listas y torneos de cuadro con jugadas
- [x] 2.4 Resumen con filas creadas por tipo; test de que dos siembras con la misma semilla producen los mismos nombres e ids (función pura del generador)

## 3. Escenarios k6

- [x] 3.1 `load/lib/journey.js`: recorrido sin sesión (Inicio, Explorar, búsqueda y sugerencias, artista, disco, canción, torneo, imagen para compartir) y con sesión (login, valorar, añadir a lista, actividad), con etiqueta `group` y checks de contenido
- [x] 3.2 IP por usuario virtual en `X-Forwarded-For`; métrica `rate_limited` para las 429; `expectedStatuses` para las 4xx esperadas
- [x] 3.3 `load/{smoke,load,stress,spike,soak}.js` con los perfiles del diseño (D2), ajustables por variables de entorno
- [x] 3.4 Umbrales de línea base (D7): sin 5xx, checks al 100 % en humo y > 99 % en el resto, percentiles por grupo en el resumen

## 4. Orquestador

- [x] 4.1 `scripts/load/run.ts` + script `load` en `package.json`: `--setup` (base + siembra), escenario desconocido lista los válidos, guarda de la base
- [x] 4.2 Build (salvo `LOAD_SKIP_BUILD=1`), `next start` con `serverEnv()`, `AUTH_TRUSTED_PROXY=1` y `METRICS_TOKEN` de la corrida; espera a `/api/health/ready`
- [x] 4.3 `k6 run --summary-export`, lecturas de `/api/metrics` cada 10 s, parada del servidor también si k6 falla, resultados en `load/.results/<escenario>-<fecha>/` (en `.gitignore`)
- [x] 4.4 Test de la parte pura del orquestador (argumentos, nombre de la carpeta, parseo de las lecturas de métricas)

## 5. Workflow manual

- [x] 5.1 `.github/workflows/load.yml`: solo `workflow_dispatch` (escenario y tamaño), Postgres efímero, `grafana/setup-k6-action`, sube `load/.results/` como artefacto
- [x] 5.2 Comprobar que ningún otro disparador lo lanza (test que lee el YAML, como los de la lista del CI)

## 6. Línea base y documentación

- [x] 6.1 Correr `smoke` y después `load` con tamaño `m` en esta máquina; guardar los números
- [x] 6.2 `docs/06-operations/load-testing.md`: cómo correr, qué mide, la línea base medida y los umbrales propuestos (pendientes de decisión del dueño)
- [x] 6.3 ADR 0095 (pruebas de carga con k6, BD dedicada, línea base antes de umbrales); `testing-strategy.md` (fase 3 hecha); AGENTS.md (comando `load`)
- [x] 6.4 `pnpm run verify` sobre el árbol final
