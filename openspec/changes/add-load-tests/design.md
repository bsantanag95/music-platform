## Context

`docs/06-operations/testing-strategy.md` deja la fase 3 (carga) como la única sin hacer. Lo que ya existe y se reutiliza:

- Los E2E levantan `next start` sobre un build de producción con `serverEnv()` (`e2e/lib/env.ts`): sin user agents externos, así
  MusicBrainz, Wikimedia y ListenBrainz fallan cerrado y nada sale a internet.
- `judgeSmokeDb` (`scripts/verify/lib/env.ts`) decide si una base es de prueba (nombre con `scratch`/`test`/`ci`/`tmp` como palabra
  entera). No sirve aquí: `loadtest` no la contiene como palabra, y además aceptaría `music_platform_scratch`.
- `/api/metrics` (ADR 0071) expone en formato Prometheus las peticiones y su latencia por ruta, el trabajo en segundo plano (encolado,
  descartado), la memoria del proceso y el estado de apagado; exige `METRICS_TOKEN` (≥ 32 caracteres).
- Los límites de entrada se comparten entre instancias en Postgres (ADR 0067) y leen la IP con `AUTH_TRUSTED_PROXY` (número de saltos);
  sin proxy de confianza no hay clave por IP.
- k6 v2.4.0 ya está instalado en esta máquina (winget). Decisiones del dueño: BD aparte, medir antes de fijar umbrales.

## Goals / Non-Goals

**Goals:** capacidad medida y repetible con un comando; saber qué recurso se agota primero; aislamiento total (BD propia, sin internet).

**Non-Goals:** umbrales de tiempo o SLOs (cambio posterior, con la línea base); infraestructura de producción (balanceador, CDN,
autoescalado); medir las APIs externas; optimizar lo que aparezca.

## Decisions

### D1. k6 como binario aparte, escenarios en JavaScript plano

Los escenarios viven en `load/*.js` y solo importan módulos de k6 (`k6/http`, `k6/metrics`, `k6/execution`). No hay dependencia npm ni
paso de build: el código de la app no se importa desde k6 (k6 no es Node). Alternativas: Artillery o autocannon en npm (dependencia nueva,
y autocannon no modela recorridos); escribir un generador propio (reinventa percentiles y perfiles de carga). k6 ya era la recomendación
de la auditoría.

### D2. Un solo recorrido, cinco perfiles

`load/lib/journey.js` define el recorrido mixto y cada escenario (`smoke`, `load`, `stress`, `spike`, `soak`) solo declara sus
`options.scenarios` (ejecutor `ramping-vus` o `constant-vus`). Mezcla inicial: ~80 % visitantes sin sesión y ~20 % con sesión, con pausas
de lectura (`sleep` aleatorio de 1–5 s). Perfiles iniciales (ajustables por variables de entorno):

| Escenario | Perfil |
|---|---|
| `smoke` | 2 usuarios virtuales, 1 minuto |
| `load` | sube a 30 en 2 min, se mantiene 10 min, baja en 1 min |
| `stress` | escalones de 25 cada 3 min hasta 200 |
| `spike` | de 5 a 150 en 10 s, 2 min arriba, vuelve a 5 |
| `soak` | 20 durante 60 min |

Las personas con sesión son los usuarios virtuales 2, 7, 12… (con el 20 %), y la imagen para compartir sale en una de cada cuatro
iteraciones, empezando por la primera: así el humo, con dos usuarios virtuales, recorre todos los pasos. Las páginas siguen las
redirecciones a su URL canónica, como un navegador.

Cada petición lleva la etiqueta `group` (`home`, `explore`, `search`, `suggest`, `artist`, `album`, `song`, `tournament`, `share-image`,
`login`, `rate`, `list-add`, `activity`) para leer los percentiles por grupo.

### D3. BD dedicada `music_platform_loadtest`

`scripts/load/db.ts` crea la base (conectándose a la base `postgres` del mismo servidor que indique `LOAD_DATABASE_URL`), aplica las
migraciones con el mismo runner de `pnpm run db:migrate` y puede vaciarla (`--reset`). El orquestador exige que el nombre contenga
`loadtest` como palabra entera (guarda propia, `scripts/load/lib/guard.ts`: `judgeSmokeDb` aceptaría scratch). Alternativa descartada por el dueño: sembrar en scratch con prefijo,
que mezcla datos con los smoke y E2E y los distorsiona.

### D4. Siembra sintética determinista

`scripts/load/seed.ts` inserta por lotes (`INSERT … SELECT generate_series` o inserciones de miles de filas por sentencia, no fila por fila)
con un PRNG con semilla (`LOAD_SEED`, por defecto fija) y un tamaño (`LOAD_SCALE`, por defecto `m`):

| Tamaño | Artistas | Discos | Canciones | Personas | Valoraciones |
|---|---|---|---|---|---|
| `s` | 500 | 5 000 | 50 000 | 200 | 20 000 |
| `m` | 3 000 | 30 000 | 300 000 | 1 000 | 150 000 |

Más listas, entradas de diario, favoritos y una decena de torneos de cuadro con jugadas. Los MBID sintéticos usan el prefijo
`10ad0000-…` y los usernames `load_*`; los nombres son legibles y buscables (sílabas combinadas), para que la búsqueda y las sugerencias
encuentren resultados locales como en una base poblada. Se insertan como catálogo ya sincronizado (`discography_synced_at` puesto), así la
app no intenta completar nada desde MusicBrainz. Las personas comparten una contraseña de prueba conocida, escrita en el script, porque la
base es desechable.

### D5. Orquestador `pnpm run load -- <escenario>`

`scripts/load/run.ts`: valida el escenario y la base (D3), compila si hace falta (`LOAD_SKIP_BUILD=1` lo salta), levanta `next start` con
`serverEnv()` más `DATABASE_URL` de la base dedicada, `AUTH_TRUSTED_PROXY=1` y un `METRICS_TOKEN` aleatorio de la corrida, espera a que
`/api/health/ready` responda, corre `k6 run` con `--summary-export`, lee `/api/metrics` cada 10 s en paralelo y, al terminar, detiene el
servidor (también si k6 falla) y escribe todo en `load/.results/<escenario>-<fecha>/`. Sale con el código de k6.

### D6. Una IP por usuario virtual

Con `AUTH_TRUSTED_PROXY=1`, la IP es el último valor de `X-Forwarded-For`. Cada usuario virtual manda `10.<a>.<b>.<c>` derivada de su
número (`exec.vu.idInTest`), estable durante la corrida. Así los límites por IP trabajan (y su escritura en Postgres pesa como en
producción) sin que todo el tráfico caiga en una sola clave. Las 429 se cuentan en una métrica propia (`rate_limited`) y no fallan la
corrida. Alternativa descartada: `AUTH_TRUSTED_PROXY=0` como los E2E, que apaga las claves por IP y mide un servidor más liviano que el real.

### D7. Línea base: fallan errores, no tiempos

`thresholds` iniciales: `http_req_failed` sin respuestas 5xx (las 4xx esperadas, como 404 o 429, se marcan con
`responseCallback: http.expectedStatuses(...)`) y `checks` al 100 % en `smoke` y por encima del 99 % en los demás. Los percentiles se
registran con `summaryTrendStats: ["avg","p(50)","p(90)","p(95)","p(99)","max"]`. Tras la primera corrida de `load`, los números van a
`docs/06-operations/load-testing.md` y se proponen umbrales p95 por grupo para que el dueño decida.

### D8. Workflow solo manual

`.github/workflows/load.yml` con `workflow_dispatch` (entrada: escenario, tamaño) y servicio de Postgres efímero, `grafana/setup-k6-action`.
No hay disparador `push`/`pull_request`/`schedule`. Los tiempos de un runner compartido son orientativos: la referencia es la máquina
local, y así se documenta.

## Risks / Trade-offs

- [El generador de carga y el servidor comparten la máquina] → k6 consume CPU que le falta a Next. Se documenta y el resumen guarda la CPU
  del proceso del servidor; para números finos, correr k6 desde otra máquina (`LOAD_BASE_URL`).
- [Rutas que dependen de MusicBrainz sin user agent] → una búsqueda sin resultados locales intenta la parte remota y falla cerrado. El
  recorrido busca nombres sintéticos que existen localmente; las respuestas degradadas esperadas (200 con aviso) pasan sus checks.
- [La siembra `m` tarda] → inserciones por lote; se siembra una vez y los escenarios reutilizan la base. `s` para iterar rápido.
- [Una sola instancia] → no mide varias réplicas ni el balanceador, fuera de alcance (auditoría de escalabilidad).
- [Contraseña de prueba conocida en el script] → solo vale en la base desechable `loadtest`, que el orquestador exige por nombre.

## Migration Plan

Nada que migrar en la aplicación. La base dedicada se crea con `pnpm run load -- --setup` y se borra a mano (`DROP DATABASE`) cuando no se
necesite. Revertir es borrar `load/`, `scripts/load/` y el workflow.

## Open Questions

- Umbrales p95 por grupo: se proponen tras la primera corrida de `load` y los decide el dueño (cambio posterior).
- Si el recorrido con sesión debe escribir más (comentarios, cuadros completos): se decide mirando la línea base.
