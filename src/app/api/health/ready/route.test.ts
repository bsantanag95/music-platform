import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/db", () => ({ db: { execute } }));

import { GET } from "./route";
import { beginShutdown, resetShutdownForTests } from "@/lib/shutdown";

const READY_TIMEOUT_MS = 2000; // el tope de la ruta

beforeEach(() => {
  execute.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  resetShutdownForTests();
  vi.restoreAllMocks();
});

describe("GET /api/health/ready", () => {
  it("responde 200 cuando la base contesta", async () => {
    execute.mockResolvedValue([{ "?column?": 1 }]);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ status: "ok", checks: { database: "ok" } });
  });

  it("responde 503 cuando la base falla, sin filtrar el error", async () => {
    execute.mockRejectedValue(new Error("connect ECONNREFUSED 10.0.0.5:5432"));
    const res = await GET();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body).toEqual({ status: "unavailable", checks: { database: "error" } });
    expect(JSON.stringify(body)).not.toContain("10.0.0.5");
  });

  it("responde 503 si la base no contesta a tiempo (p. ej. pool agotado)", async () => {
    vi.useFakeTimers();
    execute.mockReturnValue(new Promise(() => {}));
    const pending = GET();
    await vi.advanceTimersByTimeAsync(READY_TIMEOUT_MS + 1);
    expect((await pending).status).toBe(503);
  });

  it("durante el apagado responde 503 sin consultar la base", async () => {
    beginShutdown("SIGTERM");
    const res = await GET();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: "shutting_down" });
    expect(execute).not.toHaveBeenCalled();
  });
});
