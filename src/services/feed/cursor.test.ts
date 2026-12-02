import { describe, expect, it } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { ApiError } from "@/lib/api/errors";
import { beforeCursor, decodeFeedCursor, encodeFeedCursor, pageByCursor, type Keyed } from "./cursor";

const ID_A = "00000000-0000-4000-8000-00000000000a";
const ID_B = "00000000-0000-4000-8000-00000000000b";
const ID_C = "00000000-0000-4000-8000-00000000000c";

function keyed(at: string, id: string, label = id): Keyed<string> {
  return { entry: label, at, id };
}

describe("encodeFeedCursor / decodeFeedCursor", () => {
  it("ida y vuelta conserva los microsegundos", () => {
    const cursor = { at: "2026-11-30T12:00:00.123456Z", id: ID_A };
    expect(decodeFeedCursor(encodeFeedCursor(cursor))).toEqual(cursor);
  });

  it("sin cursor es la primera página", () => {
    expect(decodeFeedCursor(null)).toBeNull();
    expect(decodeFeedCursor(undefined)).toBeNull();
    expect(decodeFeedCursor("")).toBeNull();
  });

  it.each([
    ["texto que no es base64 de JSON", "xyz"],
    ["JSON sin campos", Buffer.from("{}").toString("base64url")],
    ["fecha con milisegundos", Buffer.from(JSON.stringify({ at: "2026-11-30T12:00:00.123Z", id: ID_A })).toString("base64url")],
    ["id que no es UUID", Buffer.from(JSON.stringify({ at: "2026-11-30T12:00:00.123456Z", id: "1" })).toString("base64url")],
    ["fecha imposible", Buffer.from(JSON.stringify({ at: "2026-13-45T12:00:00.123456Z", id: ID_A })).toString("base64url")],
  ])("rechaza %s con VALIDATION_ERROR", (_label, raw) => {
    expect(() => decodeFeedCursor(raw)).toThrow(ApiError);
    try {
      decodeFeedCursor(raw);
    } catch (error) {
      expect((error as ApiError).code).toBe("VALIDATION_ERROR");
    }
  });
});

describe("beforeCursor", () => {
  it("compara la tupla (columna, id) contra el cursor con sus tipos", () => {
    const condition = beforeCursor(sql.raw('"rating"."updated_at"'), sql.raw('"rating"."id"'), {
      at: "2026-11-30T12:00:00.123456Z",
      id: ID_A,
    });
    const query = new PgDialect().sqlToQuery(condition!);
    expect(query.sql).toBe('("rating"."updated_at", "rating"."id") < ($1::timestamptz, $2::uuid)');
    expect(query.params).toEqual(["2026-11-30T12:00:00.123456Z", ID_A]);
  });

  it("sin cursor no agrega condición", () => {
    expect(beforeCursor(sql.raw("a"), sql.raw("b"), null)).toBeUndefined();
  });
});

describe("pageByCursor", () => {
  it("ordena por instante y desempata por id, más reciente primero", () => {
    const page = pageByCursor(
      [
        [keyed("2026-11-30T12:00:00.000002Z", ID_A), keyed("2026-11-30T12:00:00.000001Z", ID_C)],
        [keyed("2026-11-30T12:00:00.000002Z", ID_B)],
      ],
      10,
    );
    expect(page.entries).toEqual([ID_B, ID_A, ID_C]);
    expect(page).toMatchObject({ hasNext: false, nextCursor: null });
  });

  it("distingue entradas del mismo milisegundo por sus microsegundos", () => {
    const page = pageByCursor(
      [[keyed("2026-11-30T12:00:00.123001Z", ID_A)], [keyed("2026-11-30T12:00:00.123999Z", ID_B)]],
      1,
    );
    expect(page.entries).toEqual([ID_B]);
    expect(decodeFeedCursor(page.nextCursor)).toEqual({ at: "2026-11-30T12:00:00.123999Z", id: ID_B });
  });

  it("con todas las entradas en una sola fuente, el cursor apunta a la última devuelta", () => {
    const rows = Array.from({ length: 11 }, (_, index) =>
      keyed(`2026-11-30T12:00:${String(59 - index).padStart(2, "0")}.000000Z`, ID_A, `e${index}`),
    );
    const page = pageByCursor([rows, [], []], 10);
    expect(page.entries).toHaveLength(10);
    expect(page.hasNext).toBe(true);
    expect(decodeFeedCursor(page.nextCursor)?.at).toBe("2026-11-30T12:00:50.000000Z");
  });

  it("sin entradas no hay página siguiente", () => {
    expect(pageByCursor([[], []], 10)).toEqual({ entries: [], nextCursor: null, hasNext: false });
  });
});
