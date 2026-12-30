import type postgres from "postgres";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderMetrics } from "@/lib/metrics";
import { noteIndexAge, resetIndexAge } from "./age";

const HOUR = 3_600_000;
const START = Date.UTC(2027, 0, 1);
const settle = () => new Promise((resolve) => setImmediate(resolve));
const value = () => /^mb_index_dump_timestamp_seconds (\S+)$/m.exec(renderMetrics())?.[1];
const fake = (query: () => Promise<unknown>) => {
  const spy = vi.fn(query);
  return { spy, sql: spy as unknown as postgres.Sql };
};

describe("antigüedad del índice", () => {
  beforeEach(resetIndexAge);

  it("no aparece ni consulta nada hasta que alguien busca", () => {
    expect(value()).toBeUndefined();
  });

  it("expone la fecha del volcado y la relee como mucho cada hora", async () => {
    let date = new Date("2026-12-30T00:00:00Z");
    const { spy, sql } = fake(async () => [{ dump_timestamp: date }]);
    noteIndexAge(sql, START);
    noteIndexAge(sql, START + HOUR - 1);
    await settle();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(value()).toBe(String(date.getTime() / 1000));

    date = new Date("2027-01-06T00:00:00Z");
    noteIndexAge(sql, START + HOUR);
    await settle();
    expect(value()).toBe(String(date.getTime() / 1000));
  });

  it("un fallo no llega a quien busca y conserva la última fecha", async () => {
    noteIndexAge(fake(async () => [{ dump_timestamp: new Date(START) }]).sql, START);
    await settle();
    noteIndexAge(fake(async () => Promise.reject(new Error("caída"))).sql, START + HOUR);
    await settle();
    expect(value()).toBe(String(START / 1000));
  });
});
