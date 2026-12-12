# ADR 0087 — Parche de postgres.js 3.4.9 para conexiones cortadas en plena transacción

**Estado:** Aceptada (2026-12-12). Complementa ADR 0074.

## Contexto

Cuando Postgres termina una conexión a mitad de una transacción (reinicio, failover, `pg_terminate_backend`,
`idle_in_transaction_session_timeout`), drizzle manda el `ROLLBACK` por esa misma conexión. postgres.js 3.4.9 lo acepta
aunque el socket ya haya muerto, con dos resultados según el instante:

- **El proceso puede caer:** la escritura diferida encuentra `socket = null` y lanza
  `Cannot read properties of null (reading 'write')` fuera de toda promesa. Es lo que hacía fallar `chaos-db` en el CI (Linux).
- **La conexión queda inservible:** el `ROLLBACK` sigue encolado y, al reabrirse la conexión, recibe las respuestas de las
  consultas nuevas, que no terminan nunca. En Windows, con un pool de 2 y cada conexión cortada en plena transacción, se colgaban
  todas las consultas siguientes.

Upstream lo conoce (issues 1154, 1208 y 1248 de `porsager/postgres`) y lo resuelve en la 4.x. Ni 3.4.10 ni 3.4.11 cambian este código.

## Decisión

1. **Parchar 3.4.9 con `pnpm patch`** (`patches/postgres@3.4.9.patch`, `patchedDependencies` en `pnpm-workspace.yaml`), en
   `src/` y `cjs/src/` de `connection.js`:
   - una consulta que llega sin socket se rechaza con `CONNECTION_CLOSED`, y la conexión sigue disponible para reabrirse;
   - al cerrarse el socket, se rechaza todo lo encolado, también si el cierre fue con error, y se limpia el estado de la consulta
     anterior y la escritura pendiente.
2. **`chaos-db` lo cubre:** corta dos veces cada conexión del pool en plena transacción y exige que todo falle sin colgarse y que el
   pool se recupere.

Las consultas cortadas siguen fallando: no se reintentan (ADR 0074).

## Alternativas descartadas

- **Pasar a postgres.js 4.x.** Es el destino, pero cambia el reparto de consultas entre conexiones, los tipos y el manejo de
  errores: merece su propio cambio, con sus pruebas.
- **Un `uncaughtException` global.** Evita la caída, pero no la conexión colgada, y esconde otros errores.
- **Ajustar el smoke test.** El fallo es del cliente y alcanza a producción.

## Consecuencias

- El parche está atado a 3.4.9: al actualizar `postgres`, pnpm falla si el parche ya no corresponde a ninguna versión instalada. Con la
  4.x, quitar `patches/postgres@3.4.9.patch` y su entrada, y comprobar que `chaos-db` pasa sin él.
- `.gitattributes` mantiene los parches con LF para que se apliquen igual en Windows y en el CI.
