# Pruebas de carga (k6)

Fase 3 de la auditoría de testing (`testing-strategy.md`). Decisión y alternativas en el ADR 0095; change `add-load-tests`.

Miden una instancia de la app (`next start`, build de producción) sobre una **base dedicada** con un catálogo sintético
grande, sin salida a internet. Responden a tres preguntas: cuántas personas aguanta, qué se agota primero y si algo crece
sin parar. **No corren en el CI de cada push**: se lanzan a mano o con el workflow «Pruebas de carga» (`workflow_dispatch`).

## Cómo correrlas

1. Instala k6 una vez. Es un binario aparte, no una dependencia npm:

   ```powershell
   winget install GrafanaLabs.k6
   ```

   En otros sistemas: <https://grafana.com/docs/k6/latest/set-up/install-k6/>. Si no queda en el `PATH`, define `K6_BIN`.

2. Crea y siembra la base dedicada (una vez, o cuando cambie el esquema):

   ```powershell
   pnpm run load -- --setup --reset
   ```

   - Crea `music_platform_loadtest` en el mismo servidor que `DATABASE_URL` (u otra base con `LOAD_DATABASE_URL`). El nombre
     **debe llevar la palabra `loadtest`**: con cualquier otro, aborta antes de tocar nada.
   - Aplica las migraciones y siembra el tamaño `LOAD_SCALE`:
     - `m` (por defecto, el de referencia): 3 000 artistas, 30 000 discos, 300 000 canciones, 1 000 personas, 150 000
       valoraciones, 15 000 favoritos, 1 000 listas y 10 torneos. Tarda unos 80 s.
     - `s`: un sexto, unos 15 s.
   - La siembra es determinista (`LOAD_SEED`, fija por defecto).
   - Escribe `load/.data/targets.json` con los ids que recorre k6.

3. Corre un escenario, siempre empezando por `smoke`:

   ```powershell
   pnpm run load -- smoke
   ```

   - Compila; con `LOAD_SKIP_BUILD=1` reutiliza el `.next` si el código no cambió.
   - Levanta el servidor en el puerto 3190 (`LOAD_PORT`) y corre k6.
   - Lee `/api/metrics` cada 10 s y apaga el servidor al terminar, también si k6 falla.
   - Sale con el código de k6.

| Escenario | Perfil | Para qué |
|---|---|---|
| `smoke` | 2 usuarios virtuales, 1 min | Que cada paso del recorrido funcione. Va antes que cualquier otro |
| `load` | sube a 30 en 2 min, 10 min arriba, baja en 1 min | Capacidad sostenida: la línea base |
| `stress` | escalones de 25 cada 3 min hasta 200 | Qué se agota primero |
| `spike` | de 5 a 150 en 10 s, 2 min arriba, vuelve a 5 | Si el backpressure aguanta un pico y se recupera |
| `soak` | 20 durante 60 min | Si algo crece sin parar: memoria, conexiones, colas |

Los perfiles se ajustan con variables de entorno:

- `LOAD_VUS`, `LOAD_DURATION`;
- en `stress`, `LOAD_STEPS`, `LOAD_STEP_VUS` y `LOAD_STEP_DURATION`;
- en todos, `LOAD_SIGNED_IN_SHARE` (proporción con sesión, 0.2), `LOAD_THINK_MIN` y `LOAD_THINK_MAX` (pausa de lectura, 1–5 s);
- en `load` y `soak`, `LOAD_TIME_THRESHOLDS=off` para no fallar por tiempos (ver «Cuándo falla una corrida»).

Para que k6 no le quite CPU al servidor, puedes correrlo desde otra máquina contra un servidor ya levantado. En ese caso
`LOAD_BASE_URL` apunta al servidor y, si quieres las métricas, `LOAD_METRICS_TOKEN` lleva su `METRICS_TOKEN`.

## Qué hace el recorrido

`load/lib/journey.js`, común a los cinco escenarios:

- **Sin sesión (~80 %)**:
  - Inicio y Explorar;
  - dos sugerencias del buscador, de artista y de álbum;
  - la página de búsqueda;
  - un artista, un disco y una canción;
  - un torneo;
  - en una de cada cuatro vueltas, la imagen para compartir del disco.
- **Con sesión (~20 %, los usuarios virtuales 2, 7, 12…)**:
  - entra una vez con su persona sintética (`load_0001`…);
  - abre un disco y lo valora;
  - añade otro disco a su lista;
  - mira la actividad.

Detalles del tráfico:

- **IP propia por usuario virtual.** Cada uno manda su propio `X-Forwarded-For` y el servidor confía en un proxy
  (`AUTH_TRUSTED_PROXY=1`). Así los límites de entrada por IP trabajan como en producción.
- **Respuestas esperadas.**
  - Las 429 se cuentan aparte (`rate_limited`).
  - Las 404 y 409 (el disco ya estaba en la lista) no son errores.
- **Redirecciones.** Las páginas siguen la redirección a su URL canónica, como un navegador.
- **Sin internet.** El servidor corre sin user agents externos, como los E2E. Todo lo que depende de MusicBrainz, Wikimedia o
  ListenBrainz se mide en su modo degradado.

## Cuándo falla una corrida

Cualquier escenario falla por:

- una respuesta **5xx** o un error de red (`http_req_failed` debe quedar en 0);
- un **check de contenido**. En `smoke` deben pasar el 100 %; en el resto, el 99 %.

`load` y `soak` fallan además si un grupo de rutas pasa su **umbral de tiempo** (ver «Umbrales» abajo). En `smoke`,
`stress` y `spike` los percentiles (p50, p90, p95, p99) de cada grupo se registran pero no fallan nada: `smoke` mide el
arranque en frío, y los otros dos saturan a propósito.

Con `LOAD_TIME_THRESHOLDS=off` los umbrales de tiempo tampoco fallan en `load` ni en `soak`. Sirve para calibrar otra
máquina. El workflow lo usa, porque su runner aún no está calibrado.

## Qué guarda cada corrida

`load/.results/<escenario>-<AAAAMMDD-HHMMSS>/` (fuera de git; en CI, un artefacto de 30 días):

| Archivo | Contenido |
|---|---|
| `summary.json` | Resumen de k6: percentiles globales y por grupo, hasta el último byte (`http_req_duration{group:…}`) y hasta el primero (`http_req_waiting{group:…}`, lo que ya ve la persona en una página que transmite por partes, como la búsqueda); checks, `rate_limited` |
| `metrics.jsonl` | Una lectura de `/api/metrics` cada 10 s, sin las cubetas de los histogramas: memoria, CPU, retraso del event loop, colas, trabajo en segundo plano, latencia media por ruta (`_sum`/`_count`) |
| `server-stderr.log` | Registro del servidor (avisos, peticiones lentas, errores) |
| `meta.json` | Escenario, commit, tamaño y semilla del catálogo, y la máquina (los tiempos son de esa máquina) |

## Línea base (2026-12-24)

- **Corrida:** `load` con el catálogo `m`, 30 usuarios virtuales durante 13 min. k6 y el servidor compartían la máquina: Intel
  i5-8300H (8 hilos), 16 GB, Windows 11. Commit `27321467` (main antes de este cambio).
- **Resultado:**
  - 9 511 peticiones (12 por segundo) y 911 recorridos completos;
  - **0 errores 5xx** y 12 976 de 12 976 checks bien;
  - ninguna 429.

| Grupo | p50 | p90 | p95 | p99 | máx |
|---|---|---|---|---|---|
| `search` (página `/search`) | **3,15 s** | 5,64 s | 6,32 s | 8,05 s | 9,73 s |
| `home` | 498 ms | 832 ms | 924 ms | 1,36 s | 2,62 s |
| `album` | 211 ms | 778 ms | 1,08 s | 1,96 s | 4,75 s |
| `song` | 237 ms | 717 ms | 949 ms | 1,60 s | 4,52 s |
| `tournament` | 201 ms | 692 ms | 890 ms | 2,13 s | 3,62 s |
| `list-add` | 165 ms | 629 ms | 839 ms | 1,40 s | 2,73 s |
| `explore` | 206 ms | 682 ms | 822 ms | 1,46 s | 3,26 s |
| `artist` | 130 ms | 550 ms | 736 ms | 1,21 s | 2,14 s |
| `activity` | 205 ms | 459 ms | 578 ms | 1,20 s | 2,35 s |
| `share-image` | 211 ms | 415 ms | 506 ms | 649 ms | 869 ms |
| `rate` | 74 ms | 349 ms | 451 ms | 711 ms | 1,45 s |
| `suggest` | 62 ms | 240 ms | 328 ms | 548 ms | 1,16 s |
| `login` | 82 ms | 107 ms | 111 ms | 114 ms | 115 ms |

### Lo que dejó ver

1. **La búsqueda está limitada por la cola de MusicBrainz, no por el servidor.**
   - Cada búsqueda hace una petición en primer plano a MusicBrainz. La cola compartida (≥ 1,1 s entre peticiones, ADR 0067) la
     hizo esperar **2,8 s de media**: 590 peticiones, 1 632 s de espera.
   - Aquí la petición falla enseguida porque no hay user agent, pero la espera de turno es la misma que en producción, donde
     además se suma la respuesta de MusicBrainz.
   - Con 30 personas la cola ya va al límite. Con más gente que busca a la vez, la espera crece sin tope hasta que el
     backpressure (ADR 0065) la corta.
   - Mientras tanto el servidor estaba holgado: CPU media ≈ 0,6 núcleos y retraso del event loop p99 < 0,1 s en régimen.
   - Medido después (sección «Búsqueda: primer byte y tope de espera»): lo local llega en el primer trozo y lo que espera es
     solo la parte de MusicBrainz. Desde el ADR 0096 esa parte espera como mucho 4 s.
2. **El trabajo en segundo plano se satura y descarta tareas, como promete el ADR 0065.**
   - Las páginas encolan enriquecimientos que esperan turno en la misma cola de MusicBrainz.
   - Hubo 574 tareas descartadas por saturación y 500 en espera durante la meseta.
   - No hubo errores visibles: es la degradación prevista, pero confirma que la cola de MusicBrainz es el recurso que se agota
     primero.
3. **Memoria.**
   - El RSS subió de 460 MB a 1,5 GB en los primeros 8 minutos y se mantuvo ahí. El heap usado oscila entre 400 MB y 1,1 GB:
     el recolector trabaja.
   - Al bajar la carga, el RSS volvió a 760 MB.
   - Descartada una fuga lenta con `soak` (sección «Línea base con pool 20 y resistencia»).
4. **Un error repetido en el registro.** `TypeError: controller[kState].transformAlgorithm is not a function` aparecía unas
   1 600 veces, sin respuestas 5xx.
   - Investigado el 2026-12-24: sale cuando el cliente deja de leer una página que todavía se transmite por partes (búsqueda,
     artista, disco, canción). Con la respuesta leída entera no aparece. Reproducido con Next 15.5.29 y 15.5.31, en Node 24
     y 25.
   - Next solo reconoce como aborto los `AbortError`, así que este llegaba a `onRequestError` como error del render y
     sumaba en `app_server_errors_total`. En producción habría disparado la alerta `ServerRenderErrors` con cada persona que
     se va antes de que termine de cargar una página.
   - Desde entonces se cuenta en `app_aborted_stream_renders_total`, sin línea de error (`observability.md`). La línea `⨯`
     que imprime el propio Next sigue saliendo por stderr.
5. **El pool de Postgres hace cola desde el primer visitante.**
   - Al medir la línea base, `/api/metrics` no exponía el estado del pool. Desde el 2026-12-24 publica los medidores `db_pool_*`
     (`observability.md`).
   - En un `smoke` posterior, con solo 2 usuarios virtuales, el pico de consultas en vuelo llegó a 22–32 contra un pool de 5
     (`DATABASE_POOL_MAX` por defecto). Un solo render de página lanza unas veinte consultas en paralelo, así que ya esperan
     conexión.
   - Medido con `load` en la sección siguiente: con 5 conexiones, el pool explica la mayor parte del tiempo de cada página.
6. **La escritura más lenta es «añadir a la lista»**: 252 ms de media y picos de 1–2,6 s, frente a 118 ms al valorar. Con un
   pool de 20 baja a 36 ms de p50 (sección siguiente): era espera de conexión.

## Pool de Postgres: 5 frente a 20 conexiones (2026-12-24)

### Cómo se midió

- Dos corridas de `load` (catálogo `m`, 30 usuarios virtuales, 13 min) sobre main `8c53f4a3`, ya con los medidores `db_pool_*`.
- La misma máquina que la línea base. La base se volvió a sembrar desde cero antes de cada corrida.
- Solo cambia `DATABASE_POOL_MAX`: 5, el valor por defecto, frente a 20.
- Ambas sin errores 5xx y con el 100 % de los checks bien.

### Latencia por grupo

| Grupo | p50 (pool 5) | p95 (pool 5) | p50 (pool 20) | p95 (pool 20) |
|---|---|---|---|---|
| `home` | 524 ms | 966 ms | 159 ms | 251 ms |
| `album` | 265 ms | 1,04 s | 54 ms | 146 ms |
| `song` | 256 ms | 973 ms | 52 ms | 152 ms |
| `artist` | 156 ms | 750 ms | 43 ms | 126 ms |
| `explore` | 273 ms | 828 ms | 112 ms | 220 ms |
| `tournament` | 233 ms | 808 ms | 47 ms | 134 ms |
| `activity` | 209 ms | 547 ms | 62 ms | 117 ms |
| `list-add` | 201 ms | 931 ms | 36 ms | 136 ms |
| `rate` | 89 ms | 416 ms | 18 ms | 67 ms |
| `suggest` | 78 ms | 361 ms | 16 ms | 47 ms |
| `share-image` | 231 ms | 530 ms | 90 ms | 136 ms |
| `search` | 3,24 s | 6,09 s | 4,04 s | 6,25 s |

### Estado de la instancia durante la meseta

| Medida | Pool 5 | Pool 20 |
|---|---|---|
| Consultas en vuelo, media | 12,6 | 2,1 |
| Pico de consultas en vuelo (p50 / p90 / máx. por lectura de 10 s) | 53 / 70 / 99 | 35 / 44 / 58 |
| Retraso del event loop, p99 máximo | 0,17 s | 0,08 s |
| CPU | 0,73 núcleos | 0,48 núcleos |
| RSS máximo | 1,55 GB | 1,56 GB |
| Peticiones totales | 9 539 | 10 331 |

### Lectura

- **Con 5 conexiones, el pool es el cuello de botella de todas las páginas.**
  - En promedio hay 12,6 consultas en vuelo para 5 conexiones: siempre hay cola.
  - La mayor parte del tiempo de una página es esperar conexión, no ejecutar consultas.
- **Con 20 conexiones, las páginas bajan su p95 entre 4 y 8 veces.**
  - La cola casi desaparece: hay 2,1 consultas en vuelo de media. Los picos siguen, porque un render lanza unas veinte consultas a
    la vez, pero se drenan enseguida.
  - El proceso además trabaja menos: menos CPU y la mitad de retraso del event loop.
  - Con la misma pausa de lectura, cada usuario virtual completa más recorridos.
- **La búsqueda no cambia.** Está limitada por la cola de MusicBrainz (hallazgo 1 de la línea base), no por el pool. Con 20 su
  p50 incluso sube, porque llegan más búsquedas por minuto a la misma cola de una petición por segundo.
- **En producción la ganancia debería ser mayor.** Aquí Postgres está en la misma máquina. Con Neon cada consulta suma la latencia
  de red, así que cada conexión queda ocupada más tiempo.

### Decisión (2026-12-24)

- **El pool por defecto pasa de 5 a 20** (`src/db/pool-config.ts`), y el plan de despliegue usa 20 en el servicio web
  (`deployment.md`).
- **Las conexiones ociosas se cierran a los 60 s** (`idle_timeout` de postgres.js). Hasta ahora una conexión abierta no se
  cerraba nunca. Con un pool de 20, un proceso que tuvo una ráfaga retendría 20 conexiones. Varias worktrees y `next dev`
  comparten el Postgres local (100 conexiones), igual que el servicio web y los cron comparten Neon.
- **Límite que sigue vigente:** `DATABASE_POOL_MAX` × instancias + los cron ≤ `max_connections`. Se comprueba en el primer
  despliegue.

## Búsqueda: primer byte y tope de espera (2026-12-24)

### Qué ve la persona

Ráfagas de búsquedas de artista distintas a la vez, contra un build de producción sin internet y la base de carga:

| A la vez | Primer trozo, ya con lo local (p50) | Respuesta completa (p50 / p95) |
|---|---|---|
| 1 | 120 ms | 1,3 s |
| 5 | 215 ms | 2,6 s / 4,9 s |
| 15 | 872 ms | 8,1 s / 16 s |
| 30 | 1,1 s | 2,4 s / 15,1 s |

- **El primer trozo ya trae los resultados locales:** el nombre del artista va en él.
- **Lo que espera es la parte de MusicBrainz:** la lista completa y el salto directo cuando hay una coincidencia exacta única.
- **Con 15 o más búsquedas a la vez**, esa parte llegaba al tope general de 15 s (ADR 0065).

### Con el tope de 4 s (ADR 0096)

Corrida de `load` (catálogo `m`, 30 usuarios virtuales, pool de 20). La primera desde que el resumen mide también el primer
byte por grupo:

| `search` | Antes (pool 20, sin tope) | Con el tope de 4 s |
|---|---|---|
| Primer byte, p50 / p95 | — (no se medía) | 35 ms / 95 ms |
| Respuesta completa, p50 | 4,04 s | 2,27 s |
| Respuesta completa, p95 | 6,25 s | 4,21 s |
| Respuesta completa, máx. | 8,37 s | 5,23 s |

- **61 búsquedas se cortaron en los 4 s** (`capped_wait`) y se quedaron con lo local y el aviso.
- **Sin respuestas 5xx y con el 100 % de los checks bien.**
- **Las demás páginas salieron más lentas que en la corrida anterior con pool 20**, por ejemplo `album` p95 766 ms frente a
  146 ms.
  - El cambio no toca su camino: solo afecta a las búsquedas por texto en MusicBrainz.
  - Durante esta corrida había otros procesos de Node y de Postgres activos en la máquina: la comparación de páginas entre
    las dos corridas no es fiable. La línea base nueva, con la máquina en reposo, está en la sección siguiente.

## Línea base con pool 20 y resistencia (2026-12-24)

Corrida para fijar umbrales, con la máquina en reposo: un muestreo cada 30 s no encontró ningún proceso de Node ajeno a la
prueba durante las dos corridas (152 muestras). Commit `332089ec`, catálogo `m` sembrado de nuevo antes de cada corrida,
`DATABASE_POOL_MAX` por defecto (20). Resultados en `load-20261225-010923` y `soak-20261225-012742`.

- `load`: 30 usuarios virtuales, 13 min, 1 042 recorridos y 10 975 peticiones.
- `soak`: 20 usuarios virtuales constantes, 60 min, 3 627 recorridos y 38 356 peticiones.
- En las dos: 0 respuestas fallidas, 100 % de los checks bien, 0 en `app_server_errors_total`.

### Latencia por grupo (p95)

| Grupo | `load` | `soak` | Máx. en `soak` |
| --- | --- | --- | --- |
| `home` | 285 ms | 411 ms | 1,98 s |
| `explore` | 233 ms | 309 ms | 1,28 s |
| `activity` | 140 ms | 200 ms | 474 ms |
| `album` | 174 ms | 200 ms | 930 ms |
| `song` | 169 ms | 195 ms | 973 ms |
| `artist` | 143 ms | 180 ms | 969 ms |
| `tournament` | 143 ms | 198 ms | 789 ms |
| `share-image` | 154 ms | 201 ms | 445 ms |
| `list-add` | 161 ms | 188 ms | 1,13 s |
| `rate` | 71 ms | 97 ms | 552 ms |
| `suggest` | 64 ms | 71 ms | 513 ms |
| `search`, primer byte | 31 ms | 41 ms | — |
| `search`, completa | 3,96 s | 3,45 s | 4,48 s |
| `login` | 75 ms | 1,64 s | 1,64 s |

- **`soak` sale entre un 15 y un 45 % más lento que `load`, con menos usuarios.** El tiempo medio de los route handlers
  pasa de 18–24 ms en los primeros 30 min a 31–37 ms en los últimos 30, sin crecer de forma sostenida. Una explicación
  posible, no comprobada, es que la base crece durante la hora con las valoraciones y los añadidos a listas del recorrido.
- **`login` en `soak` no mide la app en régimen**: los 20 usuarios inician sesión a la vez en el primer segundo y el hash de
  contraseñas se hace cola. En `load`, con subida gradual, queda en 75 ms.
- **La búsqueda completa queda acotada por el tope de 4 s** (ADR 0096): el máximo, 4,48 s, es el tope más el render.

### Estado de la instancia en `soak`

| Tramo | RSS mín. | Heap usado mín. | Heap usado mediana | Event loop p99 (mediana) |
| --- | --- | --- | --- | --- |
| 0–10 min | 476 MB | 300 MB | 638 MB | 54 ms |
| 10–20 min | 1 520 MB | 361 MB | 777 MB | 52 ms |
| 20–30 min | 1 589 MB | 356 MB | 753 MB | 50 ms |
| 30–40 min | 1 618 MB | 323 MB | 868 MB | 75 ms |
| 40–50 min | 1 630 MB | 368 MB | 890 MB | 72 ms |
| 50–60 min | 1 684 MB | 392 MB | 925 MB | 67 ms |

- **Sin fuga.** El suelo del heap tras cada recolección se queda entre 300 y 390 MB durante toda la hora. El RSS sube a
  1,5 GB en los primeros 10 min y luego solo 160 MB en 50 min: es la reserva de V8, no memoria retenida. Cierra el punto
  pendiente del hallazgo 3.
- CPU estable entre 0,38 y 0,44 núcleos. Pool: 1,9 consultas en vuelo de media, pico máximo 62.
- El event loop tiene un pico de 4,4 s en el arranque (compilación en frío, también en `load`) y después se queda por debajo
  de 135 ms.
- **Se descartan unas 530 tareas en segundo plano cada 10 min** («segundo plano saturado»). Son las búsquedas de videos del
  artista, que sin salida a internet esperan su turno en la cola de MusicBrainz: el descarte bajo carga del ADR 0065
  funciona como se diseñó.
- **Las líneas `[TypeError: controller[kState].transformAlgorithm is not a function]` siguen en stderr** (2 520 en `load`,
  8 493 en `soak`, unas 2,3 por recorrido), sin fecha y sin pasar por `log`. No llegan a `onRequestError`:
  `app_aborted_stream_renders_total` y `app_server_errors_total` se quedan en 0, así que no disparan alertas. Son la línea
  que imprime el propio Next (hallazgo 4).

## Estrés y pico (2026-12-29)

Corridas de referencia de `spike` y `stress` con la máquina de la línea base. Un muestreo cada 5 s confirmó que ningún otro
proceso de Node compitió por la CPU en ninguna de las dos. Commit `11c7af60`, catálogo `m` sembrado de nuevo antes de cada
corrida, pool de 20. Resultados en `spike-20261229-192418` y `stress-20261229-193415`.

En las dos: **0 respuestas fallidas** (4 987 y 41 637 peticiones), 100 % de los checks bien, ninguna 429 y nada en
`app_server_errors_total`. Bajo saturación la app se vuelve lenta, pero no falla.

### `stress`: escalones de 25 usuarios virtuales

Medido en los 2 min 30 s estables de cada escalón. Tiempos p50 / p95.

| Usuarios | Peticiones/s | `home` | `album` | `suggest` | `search`, primer byte | CPU servidor (núcleos) | Consultas en vuelo (media) |
|---|---|---|---|---|---|---|---|
| 25 | 12,1 | 212 / 452 ms | 68 / 267 ms | 20 / 77 ms | 20 / 43 ms | 0,52 | 5 |
| 50 | 22,9 | 311 / 763 ms | 182 / 810 ms | 47 / 230 ms | 27 / 82 ms | 0,89 | 16 |
| 75 | 27,0 | 759 ms / 1,19 s | 1,01 / 2,05 s | 267 / 582 ms | 50 / 104 ms | 1,06 | 58 |
| 100 | 29,9 | 1,04 / 1,89 s | 1,68 / 3,13 s | 481 ms / 1,15 s | 45 / 116 ms | 1,10 | 124 |
| 125 | 34,3 | 1,16 / 1,57 s | 2,10 / 3,44 s | 634 / 970 ms | 40 / 77 ms | 1,13 | 149 |
| 150 | 35,0 | 1,52 / 2,11 s | 3,12 / 4,74 s | 875 ms / 1,33 s | 42 / 100 ms | 1,14 | 217 |
| 175 | 31,7 | 2,20 / 3,60 s | 4,84 / 7,78 s | 1,32 / 2,12 s | 42 / 84 ms | 1,13 | 303 |
| 200 | 29,9 | 2,82 / 3,98 s | 6,65 / 9,67 s | 1,82 / 2,61 s | 46 / 104 ms | 1,13 | 370 |

- **El límite cómodo de una instancia en esta máquina está cerca de 50 usuarios virtuales** (unas 23 peticiones/s). Entre 50
  y 75, el p50 del disco pasa de 182 ms a 1 s. Desde 75 el rendimiento casi no crece: el máximo son 35 peticiones/s, con 150.
- **Un usuario virtual no equivale a una persona conectada**: espera solo 1–5 s entre páginas, menos que una persona que lee.
- **Lo primero que se agota es el proceso de Node, no Postgres ni el pool.**
  - La CPU del servidor se queda clavada en 1,1 núcleos desde 75 usuarios. El código de JavaScript corre en un solo hilo, así
    que ese es su techo. La máquina seguía con cerca de la mitad de la CPU libre.
  - La cola del pool crece hasta 370 consultas, pero **es un síntoma**. En `pg_stat_activity`, el 85 % de las conexiones activas
    estaban en `ClientRead`: Postgres esperaba a que Node le mandara el siguiente mensaje. Otras 10 de las 20 conexiones
    estaban ociosas mientras había cientos de consultas en cola. Casi no hubo esperas por bloqueos ni por disco.
  - Postgres usó entre 1 y 1,8 núcleos y ninguna consulta domina. La que más aparece (6,8 % de las muestras de conexiones
    activas) es la de discos mejor valorados, que agrupa toda la tabla `rating` en cada visita.
- **Consecuencia: subir `DATABASE_POOL_MAX` por encima de 20 no ayudaría con esta carga.** Lo que da más capacidad es sumar
  instancias (una por núcleo) o reducir el trabajo de JavaScript por página.
- **La búsqueda aguanta**: el primer byte, con lo local, no pasa de 116 ms de p95 en ningún escalón. La respuesta completa sí
  crece (p95 de 3,7 s a 15,7 s): el tope de 4 s del ADR 0096 solo cubre la espera de MusicBrainz, no la del render saturado.
- **Memoria**: el RSS llega a 2,2 GB en el escalón de 75 y ya no sube. Con 16 GB V8 no tiene prisa por recolectar; cuánto
  necesita un contenedor con menos memoria no está medido.
- **Al retirar la carga se recupera**: la cola del pool volvió a 0 en unos 30 s.
- Se descartaron 5 016 tareas en segundo plano y 1 637 búsquedas se quedaron con lo local por el tope de 4 s: es la
  degradación prevista (ADR 0065 y 0096).

### `spike`: de 5 a 150 usuarios en 10 s

| Grupo | Antes (5) | Pico (150, 2 min) | Después (5) |
|---|---|---|---|
| `home` | 168 ms / 1,37 s | 3,71 / 5,55 s | 157 / 321 ms |
| `album` | 62 / 144 ms | 4,46 / 7,58 s | 56 / 479 ms |
| `artist` | 56 / 114 ms | 866 ms / 4,30 s | 54 / 339 ms |
| `suggest` | 18 / 36 ms | 1,04 / 2,47 s | 13 / 60 ms |
| `search`, primer byte | 19 / 39 ms | 65 / 126 ms | 15 / 51 ms |
| Peticiones/s | 2,7 | 28,3 | 4,2 |
| Consultas en vuelo (media) | 0 | 291 | 0,6 |

- **Aguanta el pico sin errores y se recupera sola**: al bajar, los p50 vuelven a los de antes. Los p95 quedan algo más altos
  en los 90 s siguientes, mientras drena lo pendiente. El p95 de `home` antes del pico es la primera visita en frío.
- **El pico repentino sale peor que los mismos 150 usuarios en `stress`** (`home` p50 3,71 s frente a 1,52 s). Explicación
  probable, no comprobada: la app llega en frío y todos piden Inicio a la vez.

### Qué no dicen estas corridas

- k6, el servidor y Postgres comparten la máquina, aunque k6 usó menos de 0,1 núcleos. En producción Postgres está en otra
  máquina y cada consulta suma la latencia de red: el límite de ahí hay que medirlo ahí.
- No se perfiló qué parte del render gasta la CPU. Es el paso siguiente si se quiere subir el límite por instancia.

## Umbrales (2026-12-25)

Fijados por el dueño el 2026-12-25 a partir de la línea base con pool 20 y de `soak` (sección anterior). Están en
`load/lib/journey.js` (`timedGroupThresholds`) y los aplican `load` y `soak`. Cada umbral es el p95 más alto de las dos corridas, con margen de un poco menos del doble: entre `load` y `soak` ya hay hasta un
45 % de diferencia.

| Grupo | Métrica | Umbral propuesto | Medido (peor) |
| --- | --- | --- | --- |
| `home`, `explore` | `http_req_duration` | p95 < 800 ms | 411 ms |
| `album`, `song`, `artist`, `tournament`, `activity` | `http_req_duration` | p95 < 400 ms | 200 ms |
| `share-image` | `http_req_duration` | p95 < 400 ms | 201 ms |
| `rate`, `list-add` | `http_req_duration` | p95 < 400 ms | 188 ms |
| `suggest` | `http_req_duration` | p95 < 200 ms | 71 ms |
| `search` | `http_req_waiting` (primer byte) | p95 < 300 ms | 41 ms |
| `search` | `http_req_duration` | p99 < 6 s | máx. 4,48 s |

- **La búsqueda completa** mide la cola de MusicBrainz, no la app. Su umbral solo vigila que el tope de 4 s del ADR 0096 siga
  funcionando.
- **`login` queda sin umbral**: mide una ráfaga de inicios de sesión simultáneos al arrancar, no el régimen.
- **Los valores valen para la máquina de referencia** (i5-8300H, 8 hilos, 16 GB) o una equivalente, con 30 usuarios
  virtuales en `load` y el catálogo `m`. El runner del workflow `workflow_dispatch` es otra máquina: antes de usarlos ahí
  hace falta una corrida de calibración en él.

## Búsqueda con el índice local (2026-12-30)

`load` con 30 usuarios y 3 min de meseta, dos veces seguidas con el mismo build: sin `MB_INDEX_DATABASE_URL` y con ella (ADR 0106). Las búsquedas usan nombres
reales, no los sembrados. Resultados en `load-20261230-142347` y `load-20261230-143020`.

| p95 | Sin índice | Con índice |
|---|---|---|
| `search`, respuesta completa | 4,04 s | **0,91 s** |
| `search`, p99 | 4,39 s | 1,42 s |
| `home` | 873 ms | 516 ms |
| `album` | 584 ms | 377 ms |
| `artist` | 489 ms | 315 ms |
| `suggest` | 190 ms | 88 ms |

- De 297 búsquedas, 285 las respondió el índice y 12 fueron a MusicBrainz porque no tenía el nombre.
- **Lo que mejoró fuera de la búsqueda no se le puede atribuir:** la corrida sin índice fue la primera, y su `explore`, `song` y `list-add` también salieron
  por encima de lo habitual.
- 0 peticiones fallidas en el servidor, pero **las dos corridas salieron con error**: la página de torneo respondió 404 siempre, porque los objetivos venían
  de otra siembra (sus ids ya no existían en la base). También pasaron de su umbral `explore` (862 ms) y `list-add` (528 ms) con el índice.
