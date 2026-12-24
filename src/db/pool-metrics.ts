// Métricas del pool de Postgres (openspec: load-tests, hallazgo de la línea base; ADR 0071 y 0095). postgres.js no expone
// el estado de su pool, así que se mide desde este lado. El cliente que recibe drizzle pasa por `instrumentPool`, que
// cuenta las consultas en vuelo (desde que se mandan hasta que terminan, esperando conexión incluido) y las conexiones
// retenidas por una transacción o una reserva. Con el tamaño del pool al lado se ve la saturación:
// consultas en vuelo > tamaño = consultas haciendo cola o compartiendo conexión.

import { registerGauge } from "@/lib/metrics";

interface PoolCounters {
  inFlight: number;
  /** Máximo de consultas en vuelo desde la última lectura de las métricas: un pico entre dos lecturas no se pierde. */
  inFlightPeak: number;
  transactions: number;
  reserved: number;
}

type Thenable = { then: (onFulfilled?: (value: unknown) => unknown, onRejected?: (reason: unknown) => unknown) => unknown };

function isThenable(value: unknown): value is Thenable {
  return (typeof value === "object" || typeof value === "function") && value !== null && typeof (value as Thenable).then === "function";
}

/**
 * Cuenta la consulta mientras está en vuelo. Una consulta de postgres.js es perezosa: se manda al primer `then` (lo que
 * hace `await`). Por eso se cuenta desde ahí y no al crearla, y cada `then` suma y resta una vez: queda equilibrado aunque
 * alguien encadene varios.
 */
function trackQuery<T>(query: T, counters: PoolCounters): T {
  if (!isThenable(query)) return query;
  const originalThen = query.then;
  query.then = function (this: Thenable, onFulfilled, onRejected) {
    counters.inFlight += 1;
    counters.inFlightPeak = Math.max(counters.inFlightPeak, counters.inFlight);
    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      counters.inFlight -= 1;
    };
    return originalThen.call(
      this,
      (value) => {
        settle();
        return onFulfilled ? onFulfilled(value) : value;
      },
      (reason) => {
        settle();
        if (onRejected) return onRejected(reason);
        throw reason;
      },
    );
  };
  return query;
}

/** Cuenta la conexión mientras la retiene una transacción (`begin`) hasta que la promesa de `begin` termina. */
function trackHeld<T>(result: T, onDone: () => void): T {
  if (!isThenable(result)) {
    onDone();
    return result;
  }
  let done = false;
  const finish = () => {
    if (!done) {
      done = true;
      onDone();
    }
  };
  result.then(finish, finish);
  return result;
}

interface PoolClient {
  unsafe: (...args: never[]) => unknown;
  begin: (...args: never[]) => unknown;
  reserve: () => Promise<{ release: () => void }>;
}

/**
 * Devuelve el mismo cliente envuelto en un Proxy que cuenta su uso, y publica los medidores `db_pool_*`. El resto del
 * cliente (`options`, `end`, `listen`…) pasa sin cambios.
 */
export function instrumentPool<C extends PoolClient>(client: C, poolSize: number): C {
  const counters: PoolCounters = { inFlight: 0, inFlightPeak: 0, transactions: 0, reserved: 0 };

  registerGauge("db_pool_size", "Conexiones máximas del pool de Postgres de esta instancia (DATABASE_POOL_MAX).", "db-pool", () => [
    { labels: {}, value: poolSize },
  ]);
  registerGauge(
    "db_pool_queries_in_flight",
    "Consultas mandadas y sin terminar, incluidas las que esperan conexión (fuera de transacciones).",
    "db-pool",
    () => [{ labels: {}, value: counters.inFlight }],
  );
  registerGauge(
    "db_pool_queries_in_flight_peak",
    "Máximo de consultas en vuelo desde la lectura anterior de las métricas.",
    "db-pool",
    () => {
      const peak = counters.inFlightPeak;
      counters.inFlightPeak = counters.inFlight;
      return [{ labels: {}, value: peak }];
    },
  );
  registerGauge("db_pool_connections_held", "Conexiones retenidas por una transacción abierta o una reserva.", "db-pool", () => [
    { labels: { by: "transaction" }, value: counters.transactions },
    { labels: { by: "reserve" }, value: counters.reserved },
  ]);

  return new Proxy(client, {
    get(target, property, receiver) {
      const value: unknown = Reflect.get(target, property, receiver);
      if (typeof value !== "function") return value;
      if (property === "unsafe") {
        return (...args: never[]) => trackQuery((value as PoolClient["unsafe"]).apply(target, args), counters);
      }
      if (property === "begin") {
        return (...args: never[]) => {
          counters.transactions += 1;
          return trackHeld((value as PoolClient["begin"]).apply(target, args), () => {
            counters.transactions -= 1;
          });
        };
      }
      if (property === "reserve") {
        return async () => {
          const connection = await (value as PoolClient["reserve"]).apply(target);
          counters.reserved += 1;
          const release = connection.release.bind(connection);
          let released = false;
          connection.release = () => {
            if (!released) {
              released = true;
              counters.reserved -= 1;
            }
            release();
          };
          return connection;
        };
      }
      return value;
    },
  });
}
