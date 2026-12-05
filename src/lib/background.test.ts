import { describe, expect, it, vi } from "vitest";

const scheduled: (() => Promise<unknown>)[] = [];
vi.mock("next/server", () => ({ after: (fn: () => Promise<unknown>) => scheduled.push(fn) }));

const { BACKGROUND_CONCURRENCY, BACKGROUND_MAX_WAITING, backgroundStatsForTests, runBackground, scheduleBackground } =
  await import("./background");
const { currentLane } = await import("./work-lane");

/** Tarea que no termina hasta llamar a `finish`. */
function held() {
  let finish = () => {};
  const done = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return { task: () => done, finish };
}

describe("runBackground", () => {
  it("corre la tarea en el carril de segundo plano", async () => {
    let lane = "";
    await runBackground("prueba", async () => {
      lane = currentLane().priority;
    });
    expect(lane).toBe("background");
  });

  it(`corre como mucho ${BACKGROUND_CONCURRENCY} a la vez; el resto espera y entra al liberarse un turno`, async () => {
    const tasks = Array.from({ length: BACKGROUND_CONCURRENCY + 2 }, held);
    const started: number[] = [];
    const runs = tasks.map((t, i) =>
      runBackground("prueba", () => {
        started.push(i);
        return t.task();
      }),
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(started).toHaveLength(BACKGROUND_CONCURRENCY);
    expect(backgroundStatsForTests()).toEqual({ active: BACKGROUND_CONCURRENCY, waiting: 2 });
    tasks[0]?.finish();
    await vi.waitFor(() => expect(started).toHaveLength(BACKGROUND_CONCURRENCY + 1));
    for (const t of tasks) t.finish();
    await Promise.all(runs);
    expect(backgroundStatsForTests()).toEqual({ active: 0, waiting: 0 });
  });

  it("con la espera llena descarta la tarea sin correrla y avisa", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const blockers = Array.from({ length: BACKGROUND_CONCURRENCY + BACKGROUND_MAX_WAITING }, held);
    const runs = blockers.map((t) => runBackground("relleno", t.task));
    const dropped = vi.fn(() => Promise.resolve());
    await runBackground("sobrante", dropped);
    expect(dropped).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("sobrante"));
    for (const t of blockers) t.finish();
    await Promise.all(runs);
    warn.mockRestore();
  });

  it("un error se propaga y libera el turno", async () => {
    await expect(runBackground("prueba", () => Promise.reject(new Error("falló")))).rejects.toThrow("falló");
    expect(backgroundStatsForTests()).toEqual({ active: 0, waiting: 0 });
  });
});

describe("scheduleBackground", () => {
  it("programa la tarea con after() y la corre en segundo plano", async () => {
    let lane = "";
    scheduleBackground("prueba", async () => {
      lane = currentLane().priority;
    });
    await scheduled.pop()?.();
    expect(lane).toBe("background");
  });
});
