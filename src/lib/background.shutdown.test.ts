import { afterEach, describe, expect, it, vi } from "vitest";

// Archivo aparte: el drenaje es de una sola vez por proceso y deja el limitador sin aviso de apagado.
vi.mock("next/server", () => ({ after: () => {} }));

const { BACKGROUND_CONCURRENCY, backgroundStatsForTests, runBackground } = await import("./background");
const { beginShutdown, resetShutdownForTests } = await import("./shutdown");

afterEach(() => resetShutdownForTests());

function held() {
  let finish = () => {};
  const done = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return { task: () => done, finish };
}

describe("runBackground al apagarse", () => {
  it("descarta lo que espera turno, deja terminar lo que corre y no acepta trabajo nuevo", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const running = Array.from({ length: BACKGROUND_CONCURRENCY }, held);
    const started: string[] = [];
    const runs = running.map((t, i) =>
      runBackground(`corre-${i}`, () => {
        started.push(`corre-${i}`);
        return t.task();
      }),
    );
    const waitingTask = vi.fn(async () => {});
    const waitingRun = runBackground("espera", waitingTask);
    await Promise.resolve();
    expect(backgroundStatsForTests()).toEqual({ active: BACKGROUND_CONCURRENCY, waiting: 1 });

    beginShutdown("SIGTERM");
    await waitingRun;
    expect(waitingTask).not.toHaveBeenCalled();
    expect(backgroundStatsForTests().waiting).toBe(0);
    expect(warn.mock.calls[0]?.[0]).toContain("segundo plano drenando");
    expect(warn.mock.calls[0]?.[0]).toContain("discarded=1");

    const lateTask = vi.fn(async () => {});
    await runBackground("tarde", lateTask);
    expect(lateTask).not.toHaveBeenCalled();

    for (const t of running) t.finish();
    await Promise.all(runs);
    expect(started).toHaveLength(BACKGROUND_CONCURRENCY);
    expect(backgroundStatsForTests()).toEqual({ active: 0, waiting: 0 });
    warn.mockRestore();
  });
});
