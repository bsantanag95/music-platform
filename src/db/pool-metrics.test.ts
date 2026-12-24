import { beforeEach, describe, expect, it } from "vitest";
import { renderMetrics, resetMetricsForTests } from "@/lib/metrics";
import { instrumentPool } from "./pool-metrics";

/** Consulta perezosa como la de postgres.js: no hace nada hasta el primer `then`, y `values()` devuelve la misma. */
class FakeQuery extends Promise<unknown> {
  static get [Symbol.species]() {
    return Promise;
  }
  resolveWith!: (value: unknown) => void;
  rejectWith!: (reason: unknown) => void;
  constructor() {
    let resolve!: (value: unknown) => void;
    let reject!: (reason: unknown) => void;
    super((res, rej) => {
      resolve = res;
      reject = rej;
    });
    this.resolveWith = resolve;
    this.rejectWith = reject;
  }
  values(): this {
    return this;
  }
}

function fakeClient() {
  const queries: FakeQuery[] = [];
  const transactions: Array<() => void> = [];
  const released: string[] = [];
  const client = Object.assign(() => "tagged", {
    options: { max: 4 },
    unsafe: () => {
      const query = new FakeQuery();
      queries.push(query);
      return query;
    },
    begin: () =>
      new Promise<void>((resolve) => {
        transactions.push(resolve);
      }),
    reserve: async () => ({ release: () => void released.push("ok") }),
  });
  return { client, queries, transactions, released };
}

function gauge(name: string, labels = ""): number {
  const line = renderMetrics()
    .split("\n")
    .find((l) => l.startsWith(`${name}${labels} `));
  if (!line) throw new Error(`Falta ${name}${labels}`);
  return Number(line.split(" ").pop());
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("instrumentPool", () => {
  beforeEach(() => resetMetricsForTests());

  it("publica el tamaño del pool y deja pasar el resto del cliente", () => {
    const { client } = fakeClient();
    const instrumented = instrumentPool(client, 4);
    expect(gauge("db_pool_size")).toBe(4);
    expect(instrumented.options).toEqual({ max: 4 });
    expect(instrumented()).toBe("tagged");
  });

  it("cuenta la consulta desde el await hasta que termina, bien o con error", async () => {
    const { client, queries } = fakeClient();
    const db = instrumentPool(client, 4);
    const pending = db.unsafe().values() as FakeQuery;
    // Perezosa: creada pero sin await, todavía no está en vuelo.
    expect(gauge("db_pool_queries_in_flight")).toBe(0);
    const first = (async () => pending)();
    const failing = (async () => db.unsafe() as FakeQuery)().catch(() => "falló");
    await flush();
    expect(gauge("db_pool_queries_in_flight")).toBe(2);
    queries[0]!.resolveWith([1]);
    queries[1]!.rejectWith(new Error("x"));
    await expect(first).resolves.toEqual([1]);
    await expect(failing).resolves.toBe("falló");
    expect(gauge("db_pool_queries_in_flight")).toBe(0);
  });

  it("el pico guarda el máximo entre dos lecturas y vuelve al valor actual tras leerlo", async () => {
    const { client, queries } = fakeClient();
    const db = instrumentPool(client, 4);
    const runs = [0, 1, 2].map(() => (async () => db.unsafe() as FakeQuery)());
    await flush();
    for (const query of queries) query.resolveWith(null);
    await Promise.all(runs);
    // Cada lectura de las métricas lee (y reinicia) el pico: una sola lectura para los dos valores.
    const page = renderMetrics();
    expect(page).toContain("db_pool_queries_in_flight 0\n");
    expect(page).toContain("db_pool_queries_in_flight_peak 3\n");
    expect(gauge("db_pool_queries_in_flight_peak")).toBe(0);
  });

  it("cuenta las conexiones retenidas por transacciones y reservas", async () => {
    const { client, transactions, released } = fakeClient();
    const db = instrumentPool(client, 4);
    const tx = db.begin();
    expect(gauge("db_pool_connections_held", '{by="transaction"}')).toBe(1);
    transactions[0]!();
    await tx;
    await flush();
    expect(gauge("db_pool_connections_held", '{by="transaction"}')).toBe(0);

    const connection = await db.reserve();
    expect(gauge("db_pool_connections_held", '{by="reserve"}')).toBe(1);
    connection.release();
    connection.release();
    expect(gauge("db_pool_connections_held", '{by="reserve"}')).toBe(0);
    expect(released).toEqual(["ok", "ok"]);
  });
});
