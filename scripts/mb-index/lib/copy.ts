// Copia de una tabla del volcado con `COPY … FROM STDIN`.
//
// postgres.js no avisa si el servidor rechaza una fila a mitad de la copia, ni si la conexión se corta tras enviar la última: guarda el
// error, el stream nunca termina y la carga quedaría colgada para siempre. Por eso otra conexión comprueba que la copia siga viva.

import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type postgres from "postgres";

const WATCH_INTERVAL_MS = 1_000;
/** Sin poder preguntar durante este tiempo, se da por perdida la conexión con la base (solo pasa si está en otra máquina). */
const LOST_MS = 180_000;

/** Pasa los datos tal cual, después de comprobar que la primera fila tiene las columnas de la tabla. */
async function* withColumns(body: AsyncIterable<Buffer>, expected: number, table: string): AsyncGenerator<Buffer> {
  let head: Buffer | null = Buffer.alloc(0);
  for await (const part of body) {
    if (!head) {
      yield part;
      continue;
    }
    head = Buffer.concat([head, part]);
    const end = head.indexOf(10);
    if (end === -1) continue;
    const columns = head.subarray(0, end).toString("latin1").split("\t").length;
    if (columns !== expected) throw new Error(`La tabla «${table}» trae ${columns} columnas y se esperaban ${expected}: cambió el formato.`);
    yield head;
    head = null;
  }
  if (head && head.length > 0) throw new Error(`La tabla «${table}» está cortada.`);
}

/** Copia `body` en `table` por `sql` (una sola conexión), vigilada desde `watcher`. */
export async function copyTable(sql: postgres.Sql, watcher: postgres.Sql, table: string, body: AsyncIterable<Buffer>): Promise<void> {
  const [target] = await sql`SELECT pg_backend_pid() AS pid, count(*)::int AS columns FROM pg_attribute
                             WHERE attrelid = ${table}::regclass AND attnum > 0 AND NOT attisdropped`;
  const stream = await sql.unsafe(`COPY ${table} FROM STDIN`).writable();
  const abort = new AbortController();
  let idle = 0;
  let checking = false;
  let answeredAt = Date.now();
  const timer = setInterval(() => {
    if (checking) return;
    checking = true;
    void watcher`SELECT 1 FROM pg_stat_activity WHERE pid = ${target?.pid} AND state = 'active'`
      .then((rows) => {
        answeredAt = Date.now();
        // Dos veces seguidas: justo al terminar bien, el servidor queda libre un instante antes de que llegue el aviso.
        idle = rows.length === 0 ? idle + 1 : 0;
        if (idle >= 2) abort.abort();
      })
      .catch(() => {
        if (Date.now() - answeredAt > LOST_MS) abort.abort();
      })
      .finally(() => {
        checking = false;
      });
  }, WATCH_INTERVAL_MS);
  try {
    await pipeline(Readable.from(withColumns(body, Number(target?.columns), table)), stream, { signal: abort.signal });
  } catch (error) {
    if (abort.signal.aborted) throw new Error(`Postgres rechazó los datos de «${table}» o cortó la conexión. El detalle está en su registro.`);
    throw error;
  } finally {
    clearInterval(timer);
  }
}
