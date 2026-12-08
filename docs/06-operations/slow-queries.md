# Consultas lentas y límites de tiempo

Cómo encontrar las consultas lentas de la base y qué límites protegen el pool de conexiones (openspec
`fix-db-high-priority`, capacidad `database-operations`).

## Límites por conexión

Cada conexión de la app (`src/db/index.ts`) abre con tres límites de Postgres:

| Ajuste | Variable | Por defecto | Qué evita |
| --- | --- | --- | --- |
| `statement_timeout` | `DATABASE_STATEMENT_TIMEOUT_MS` | 30 000 ms | Una sentencia descontrolada que retiene su conexión indefinidamente |
| `lock_timeout` | `DATABASE_LOCK_TIMEOUT_MS` | 10 000 ms | Una espera larga por un bloqueo de filas, de tabla o `pg_advisory_xact_lock` |
| `idle_in_transaction_session_timeout` | — | 60 000 ms | Una transacción abierta y olvidada (ADR 0063) |

Las dos variables aceptan enteros positivos en milisegundos; un valor inválido impide arrancar y el error nombra la
variable. Al superarse un límite, Postgres cancela la sentencia con un error y la conexión vuelve al pool.

- Un **script de mantenimiento** con sentencias que tardan más (un backfill grande, por ejemplo) sube el límite solo para
  esa ejecución: `DATABASE_STATEMENT_TIMEOUT_MS=600000 npx tsx --env-file=.env scripts/<script>.ts`.
- `pnpm run db:migrate` abre su propio cliente y no aplica estos límites.

## Encontrar las consultas lentas

La app no mide el tiempo de cada consulta: el logger de Drizzle se llama antes de ejecutar y no recibe la duración. El
contador de consultas por petición (`docs/06-operations/verification.md`) detecta los N+1, pero no la lentitud. Lo mide
Postgres, con dos piezas que se activan **en el servidor** (una vez):

1. **Registro de sentencias lentas.** En `postgresql.conf` (o `ALTER SYSTEM`), y recargar la configuración:

   ```
   log_min_duration_statement = 500   # ms; registra toda sentencia que tarde más
   ```

   Las sentencias aparecen en el log del servidor con su duración y su texto.

2. **`pg_stat_statements`.** Agrega tiempo total, número de llamadas y tiempo medio por forma de sentencia:

   ```
   shared_preload_libraries = 'pg_stat_statements'   # en postgresql.conf; exige reiniciar Postgres
   ```

   Después, en cada base, con un rol con permiso: `CREATE EXTENSION pg_stat_statements;`

Con la extensión activa:

```bash
pnpm run db:slow-queries              # las 15 sentencias con más tiempo total
pnpm run db:slow-queries -- --limit 30
```

El script solo lee. Si la extensión no está instalada, termina explicando cómo activarla. Para estudiar una sentencia
concreta, `EXPLAIN (ANALYZE, BUFFERS)` con parámetros reales, en una base de scratch.

Ninguno de los dos está activado hoy en el Postgres local de desarrollo. En un servidor gestionado, ambos suelen
configurarse desde el panel del proveedor.

## Patrones conocidos

- **`or` entre dos columnas en una subconsulta correlacionada** (`where t.a = outer.id or t.b = outer.id`): Postgres no
  puede usar los índices de `a` y `b` por fila y recorre la tabla entera (con sus joins) por cada fila de fuera. Se
  reescribe como dos ramas con `union all` (o `greatest` de dos subconsultas), una por columna: cada una usa su índice y
  el resultado es el mismo. Caso real (2026-12-02): la señal de premios de las colecciones de `/explore`
  (`awardScore`, `src/services/discovery/collections/signal.ts`) tardaba 55–60 s sobre ~18 600 discos, `one-per-decade`
  superaba el `statement_timeout` en cada corrida y las portadas por década y por familia tardaban 10,5 s y 6,2 s; con
  `union all`, 1,2 s, 0,7 s y 0,5 s. `discovery.ts` resolvió lo mismo antes con subconsultas no correlacionadas.
- Para encontrarlo: medir cada subconsulta correlacionada por separado (`select <subconsulta> from <tabla exterior>`)
  con `set statement_timeout = 0` en la sesión; la que no escala con el número de filas es la culpable.
