import { beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";

const mocks = vi.hoisted(() => ({
  values: vi.fn(),
  where: vi.fn(),
  returning: vi.fn(),
  after: vi.fn(),
}));

vi.mock("@/db", () => ({
  db: {
    insert: () => ({ values: mocks.values }),
    delete: () => ({ where: (condition: SQL) => (mocks.where(condition), { returning: mocks.returning }) }),
  },
}));
vi.mock("next/server", () => ({ after: mocks.after }));

const { pruneShareEvents, recordShareEvent, shareEventCutoff } = await import("./events");

const input = { kind: "album", ref: "00000000-0000-4000-8000-000000000001", channel: "copy", format: "link" } as never;

describe("retención de compartir (fix-db-medium-priority)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.values.mockResolvedValue(undefined);
    mocks.returning.mockResolvedValue([{ id: "a" }, { id: "b" }]);
  });

  it("conserva 12 meses exactos", () => {
    expect(shareEventCutoff(new Date("2026-12-01T10:00:00Z")).toISOString()).toBe("2025-12-01T10:00:00.000Z");
  });

  it("la poda borra lo anterior al corte y cuenta las filas", async () => {
    await expect(pruneShareEvents(new Date("2026-12-01T10:00:00Z"))).resolves.toBe(2);
    const query = new PgDialect().sqlToQuery(mocks.where.mock.calls[0]![0] as SQL);
    expect(query.sql).toMatch(/"created_at" < \$1/);
    expect(query.params[0]).toBe("2025-12-01T10:00:00.000Z");
  });

  it("registrar guarda el evento y deja la poda para después de responder", async () => {
    await recordShareEvent(input);
    expect(mocks.values).toHaveBeenCalledTimes(1);
    expect(mocks.after).toHaveBeenCalledTimes(1);
    expect(mocks.where).not.toHaveBeenCalled();

    await mocks.after.mock.calls[0]![0]();
    expect(mocks.where).toHaveBeenCalledTimes(1);
  });

  it("un fallo de la poda no rompe nada", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.returning.mockRejectedValueOnce(new Error("caída"));
    await recordShareEvent(input);
    await expect(mocks.after.mock.calls[0]![0]()).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("fuera de una petición (sin `after`) registra igual", async () => {
    mocks.after.mockImplementationOnce(() => {
      throw new Error("`after` was called outside a request scope");
    });
    await expect(recordShareEvent(input)).resolves.toBeUndefined();
    expect(mocks.values).toHaveBeenCalledTimes(1);
  });
});
