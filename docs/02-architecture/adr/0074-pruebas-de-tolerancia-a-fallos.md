# ADR 0074 — Pruebas de tolerancia a fallos con inyección dentro del proceso

## Estado

Aceptado (auditoría de testing, fase 2, 2026-12-06). Estrategia general en `docs/06-operations/testing-strategy.md`; fixtures y
limpieza en `docs/06-operations/smoke-tests.md`.

## Contexto

- La app ya tenía protecciones ante fallos:
  - reintentos acotados y timeout por petición en los clientes externos;
  - backpressure en las colas salientes (ADR 0065);
  - degradación local de la búsqueda (`remoteFailed`);
  - `statement_timeout` y `lock_timeout` en el pool;
  - readiness que responde 503 con la base inalcanzable (ADR 0067);
  - drenaje ante `SIGTERM` (ADR 0069).
- Esas protecciones solo tenían pruebas unitarias sueltas con mocks. Ninguna prueba comprobaba de punta a punta, con Postgres
  real y los route handlers reales, que la instancia degrada como promete `docs/04-api/errors.md` y que se recupera sola.
- Herramientas como Toxiproxy simulan la red entre procesos. Aquí las dependencias externas ya pasan por `fetch`, que los smoke
  tests reemplazan, y los fallos de Postgres se provocan con SQL (`pg_terminate_backend`, `LOCK TABLE`, `pg_sleep`).

## Decisión

1. **Dos smoke tests de fallos, en el job `integration` del CI** (`scripts/smoke-lib/ci-list.ts`):
   - `chaos-external`: MusicBrainz responde 503, se queda sin red o cuelga hasta el timeout del cliente; Wikimedia cae; la
     cola de MusicBrainz se satura.
   - `chaos-db`: pool agotado, `statement_timeout`, `lock_timeout` con una tabla bloqueada, conexiones ociosas y en curso
     terminadas por Postgres.
2. **Inyección dentro del proceso, sin dependencias nuevas.** `scripts/smoke-lib/chaos.ts` aporta:
   - un `fetch` con un modo por proveedor;
   - una cola que reemplaza `after()`, para que el segundo plano corra de verdad y se vea si falla;
   - un registro de rechazos sin atrapar.

   Los fallos de Postgres se provocan desde una conexión aparte. Los límites se bajan por entorno (pool 2, sentencia 2 s,
   bloqueo 1 s) para que cada fallo ocurra rápido.
3. **Sin umbrales de milisegundos.** Se compara el resultado y el orden en que terminan las peticiones, por ejemplo "la ficha
   cacheada responde antes que la búsqueda colgada" o "lo rechazado responde antes que lo último aceptado". También se cuentan
   las rondas hasta que el pool se cura. Mismo criterio que el resto del CI (`ci-list.test.ts`).
4. **Lo que se exige ante cada fallo.**
   - Respuesta con la forma estándar: `{ error, code }`, o el 503 de readiness.
   - Nada se cuelga.
   - El segundo plano falla en silencio y sin escribir.
   - La instancia se recupera sola, sin reiniciarla.

## Consecuencias

- Una regresión en los reintentos, los timeouts, la degradación local, el backpressure o la configuración del pool falla en
  el CI.
- `chaos-external` tarda ~1 min: un MusicBrainz colgado agota 3 timeouts de 10 s, y la cola saturada tarda ~15 s en drenar.
  `chaos-db` tarda ~15 s.
- `chaos-db` toma durante ~1 s un bloqueo exclusivo de `artist`: correrlo solo contra una BD de scratch.
- **Comportamiento conocido (hallazgo de esta fase).** Cuando Postgres termina conexiones (reinicio, failover,
  `pg_terminate_backend`), postgres.js no reintenta. Las peticiones que llegan antes de que el cliente detecte el cierre fallan:
  - en Windows, primero con `ECONNRESET` y después con el `57P01` que mandó Postgres;
  - con el error estándar (500 `INTERNAL_ERROR`; 503 en readiness);
  - durante pocas rondas, tras las cuales el pool abre conexiones nuevas solo.

  Se acepta: reintentar consultas a ciegas podría repetir escrituras. La prueba exige forma y recuperación, no que no falle ninguna.
- Toxiproxy queda como opción para latencia o cortes de red reales entre procesos, si alguna vez hace falta probar algo que la
  inyección dentro del proceso no alcanza.
