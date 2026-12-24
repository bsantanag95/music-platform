import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPacedQueue, QueueBusyError, retryAfterMs, type PacedQueueOptions } from "./paced-queue";
import { promote, runInBackground, runInLane, type WorkLane } from "./work-lane";
import { beginShutdown, resetShutdownForTests } from "./shutdown";

const BASE: PacedQueueOptions = {
  name: "prueba",
  intervalMs: 1000,
  foregroundMaxWaitMs: 5000,
  backgroundMaxQueued: 3,
  backgroundMaxWaitMs: 60_000,
  warn: () => {},
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  resetShutdownForTests();
});

/** Tarea que registra su orden de inicio. */
function recorder() {
  const started: string[] = [];
  const task = (label: string) => () => {
    started.push(label);
    return Promise.resolve(label);
  };
  return { started, task };
}

describe("createPacedQueue", () => {
  it("respeta el intervalo entre el inicio de dos tareas", async () => {
    const queue = createPacedQueue(BASE);
    const { started, task } = recorder();
    void queue.run(task("a"));
    void queue.run(task("b"));
    await vi.advanceTimersByTimeAsync(0);
    expect(started).toEqual(["a"]);
    await vi.advanceTimersByTimeAsync(999);
    expect(started).toEqual(["a"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(started).toEqual(["a", "b"]);
  });

  it("el primer plano pasa delante del segundo plano ya encolado", async () => {
    const queue = createPacedQueue(BASE);
    const { started, task } = recorder();
    void queue.run(task("primero"));
    runInBackground(() => {
      void queue.run(task("fondo-1"));
      void queue.run(task("fondo-2"));
    });
    void queue.run(task("usuario"));
    await vi.advanceTimersByTimeAsync(5000);
    expect(started).toEqual(["primero", "usuario", "fondo-1", "fondo-2"]);
  });

  it("una tarea de segundo plano que sube a primer plano adelanta sin moverse de la cola", async () => {
    const queue = createPacedQueue(BASE);
    const { started, task } = recorder();
    const lane: WorkLane = { priority: "background" };
    void queue.run(task("primero"));
    runInBackground(() => void queue.run(task("otro-fondo")));
    runInLane(lane, () => void queue.run(task("compartida")));
    promote(lane);
    await vi.advanceTimersByTimeAsync(5000);
    expect(started).toEqual(["primero", "compartida", "otro-fondo"]);
  });

  it("rechaza al momento el primer plano si la espera estimada supera el tope", async () => {
    const warn = vi.fn();
    const queue = createPacedQueue({ ...BASE, warn });
    const pending = Array.from({ length: 6 }, () => queue.run(() => Promise.resolve("ok")));
    // Seis por delante a un segundo cada una: la séptima esperaría 6 s, más que el tope de 5 s.
    await expect(queue.run(() => Promise.resolve("tarde"))).rejects.toMatchObject({ reason: "foreground_wait" });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("[prueba] cola saturada");
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(Promise.all(pending)).resolves.toHaveLength(6);
  });

  it("con tope por llamada rechaza al momento lo que el tope general aún admitiría", async () => {
    const queue = createPacedQueue(BASE);
    const pending = Array.from({ length: 3 }, () => queue.run(() => Promise.resolve("ok")));
    // Tres por delante: 3 s de espera, dentro del tope general (5 s) pero no del de la llamada (2 s).
    await expect(queue.run(() => Promise.resolve("búsqueda"), { maxWaitMs: 2000 })).rejects.toMatchObject({ reason: "capped_wait" });
    await expect(
      (async () => {
        const admitted = queue.run(() => Promise.resolve("sin tope"));
        await vi.advanceTimersByTimeAsync(5000);
        return admitted;
      })(),
    ).resolves.toBe("sin tope");
    await expect(Promise.all(pending)).resolves.toHaveLength(3);
  });

  it("con tope por llamada sale de la cola si al cumplirse sigue esperando, sin gastar turno", async () => {
    // La estimación no ve el turno compartido: otra instancia tiene los próximos 5 s.
    const reserveSlot = vi.fn().mockResolvedValueOnce(0).mockResolvedValue(5000);
    const queue = createPacedQueue({ ...BASE, reserveSlot });
    const { started, task } = recorder();
    void queue.run(task("a"));
    const capped = queue.run(task("búsqueda"), { maxWaitMs: 2000 });
    const rejection = expect(capped).rejects.toMatchObject({ reason: "capped_wait" });
    await vi.advanceTimersByTimeAsync(2100);
    await rejection;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(started).toEqual(["a"]);
  });

  it("con tope por llamada, una tarea que ya tiene turno termina aunque tarde más que el tope", async () => {
    const queue = createPacedQueue(BASE);
    const slow = queue.run(() => new Promise((resolve) => setTimeout(() => resolve("lenta"), 3000)), { maxWaitMs: 1000 });
    await vi.advanceTimersByTimeAsync(3100);
    await expect(slow).resolves.toBe("lenta");
  });

  it("el segundo plano no cuenta para la espera del primer plano", async () => {
    const queue = createPacedQueue({ ...BASE, backgroundMaxQueued: 50 });
    runInBackground(() => {
      for (let i = 0; i < 20; i++) void queue.run(() => Promise.resolve(i));
    });
    await expect(
      (async () => {
        const result = queue.run(() => Promise.resolve("usuario"));
        await vi.advanceTimersByTimeAsync(2000);
        return result;
      })(),
    ).resolves.toBe("usuario");
  });

  it("acota el segundo plano: con la cola llena rechaza la nueva", async () => {
    const queue = createPacedQueue(BASE);
    void queue.run(() => Promise.resolve("en curso"));
    const queued = runInBackground(() => [1, 2, 3].map((i) => queue.run(() => Promise.resolve(i))));
    const overflow = runInBackground(() => queue.run(() => Promise.resolve(4)));
    await expect(overflow).rejects.toBeInstanceOf(QueueBusyError);
    await expect(overflow).rejects.toMatchObject({ reason: "background_full" });
    await vi.advanceTimersByTimeAsync(5000);
    await expect(Promise.all(queued)).resolves.toEqual([1, 2, 3]);
  });

  it("descarta el segundo plano que caducó en la cola sin ejecutarlo", async () => {
    const queue = createPacedQueue({ ...BASE, foregroundMaxWaitMs: 1_000_000, backgroundMaxWaitMs: 3000 });
    const ran = vi.fn(() => Promise.resolve("fondo"));
    for (let i = 0; i < 5; i++) void queue.run(() => Promise.resolve(i));
    const stale = runInBackground(() => queue.run(ran));
    const settled = stale.catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await settled).toMatchObject({ reason: "background_expired" });
    expect(ran).not.toHaveBeenCalled();
  });

  it("una tarea abortada en cola sale sin gastar turno", async () => {
    const queue = createPacedQueue(BASE);
    const { started, task } = recorder();
    void queue.run(task("a"));
    const controller = new AbortController();
    const aborted = queue.run(task("abortada"), { signal: controller.signal });
    void queue.run(task("c"));
    controller.abort(new Error("se fue"));
    await expect(aborted).rejects.toThrow("se fue");
    await vi.advanceTimersByTimeAsync(1000);
    expect(started).toEqual(["a", "c"]);
  });

  it("el error de una tarea no rompe la cola", async () => {
    const queue = createPacedQueue(BASE);
    const failing = queue.run(() => Promise.reject(new Error("falló")));
    const next = queue.run(() => Promise.resolve("sigue"));
    await expect(failing).rejects.toThrow("falló");
    await vi.advanceTimersByTimeAsync(1000);
    await expect(next).resolves.toBe("sigue");
  });

  it("con turno compartido espera además lo que pide la reserva, una por tarea", async () => {
    const reserveSlot = vi.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(3000);
    const queue = createPacedQueue({ ...BASE, reserveSlot });
    const { started, task } = recorder();
    void queue.run(task("a"));
    void queue.run(task("b"));
    await vi.advanceTimersByTimeAsync(0);
    expect(started).toEqual(["a"]);
    // El intervalo local (1 s) ya pasó, pero otra instancia tiene los próximos 3 s.
    await vi.advanceTimersByTimeAsync(3500);
    expect(started).toEqual(["a"]);
    await vi.advanceTimersByTimeAsync(600);
    expect(started).toEqual(["a", "b"]);
    expect(reserveSlot).toHaveBeenCalledTimes(2);
  });

  it("sin tareas en cola no reserva turno", async () => {
    const reserveSlot = vi.fn().mockResolvedValue(0);
    const queue = createPacedQueue({ ...BASE, reserveSlot });
    const controller = new AbortController();
    const aborted = queue.run(() => Promise.resolve("x"), { signal: controller.signal });
    controller.abort(new Error("se fue"));
    await expect(aborted).rejects.toThrow("se fue");
    await vi.advanceTimersByTimeAsync(2000);
    expect(reserveSlot).not.toHaveBeenCalled();
  });

  it("avisa como mucho una vez por ventana", async () => {
    const warn = vi.fn();
    const queue = createPacedQueue({ ...BASE, backgroundMaxQueued: 0, warn });
    for (let i = 0; i < 5; i++) await runInBackground(() => queue.run(() => Promise.resolve(i))).catch(() => {});
    expect(warn).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60_000);
    await runInBackground(() => queue.run(() => Promise.resolve(0))).catch(() => {});
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[1]?.[0]).toContain("5 tareas");
  });
});

describe("retryAfterMs", () => {
  it("lee segundos y los acota", () => {
    expect(retryAfterMs("2", 10_000)).toBe(2000);
    expect(retryAfterMs("120", 10_000)).toBe(10_000);
    expect(retryAfterMs(null, 10_000)).toBeNull();
    expect(retryAfterMs("Wed, 21 Oct 2015 07:28:00 GMT", 10_000)).toBeNull();
  });
});

describe("apagado (ADR 0069)", () => {
  it("descarta el segundo plano en cola, rechaza el nuevo y deja seguir el primer plano", async () => {
    const queue = createPacedQueue(BASE);
    const { started, task } = recorder();
    void queue.run(task("primero"));
    const queuedBackground = runInBackground(() => queue.run(task("refresco")));
    const foreground = queue.run(task("persona"));
    await vi.advanceTimersByTimeAsync(0);
    expect(started).toEqual(["primero"]);

    beginShutdown("SIGTERM");
    await expect(queuedBackground).rejects.toMatchObject({ name: "QueueBusyError", reason: "shutting_down" });
    await expect(runInBackground(() => queue.run(task("tarde")))).rejects.toMatchObject({ reason: "shutting_down" });

    await vi.advanceTimersByTimeAsync(1000);
    await expect(foreground).resolves.toBe("persona");
    expect(started).toEqual(["primero", "persona"]);
  });
});
