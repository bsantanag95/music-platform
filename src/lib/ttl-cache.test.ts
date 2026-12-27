import { describe, expect, it, vi } from "vitest";
import { createKeyedTtlCache, createTtlCache } from "./ttl-cache";

// Sin jitter por defecto en estas pruebas: el vencimiento cae justo en `ttlMs` y los tiempos son exactos.
const make = (load: () => Promise<string>, extra: { jitter?: number; random?: () => number; staleMs?: number } = {}) =>
  createTtlCache<string>({ ttlMs: 1000, load, onError: () => "degradado", errorLabel: "falló", jitter: 0, ...extra });

/** Deja correr las promesas pendientes (el recálculo de fondo). */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("createTtlCache", () => {
  it("reutiliza el valor dentro de la vigencia", async () => {
    const load = vi.fn().mockResolvedValue("v");
    const cache = make(load);

    await cache.get(0);
    await cache.get(999);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("stale-while-revalidate: al vencer devuelve el valor anterior al instante y recalcula en segundo plano", async () => {
    const load = vi.fn().mockResolvedValueOnce("viejo").mockResolvedValueOnce("nuevo");
    const cache = make(load);
    await cache.get(0);

    // Vencido: nadie espera la lectura nueva.
    await expect(cache.get(1000)).resolves.toBe("viejo");
    expect(load).toHaveBeenCalledTimes(2);
    await settle();
    await expect(cache.get(1001)).resolves.toBe("nuevo");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("muchas visitas tras el vencimiento disparan un solo recálculo (request coalescing)", async () => {
    let finish: (value: string) => void = () => {};
    const load = vi
      .fn()
      .mockResolvedValueOnce("viejo")
      .mockImplementationOnce(() => new Promise<string>((resolve) => (finish = resolve)));
    const cache = make(load);
    await cache.get(0);

    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => cache.get(1000 + i)));
    expect(results.every((value) => value === "viejo")).toBe(true);
    expect(load).toHaveBeenCalledTimes(2);
    finish("nuevo");
    await settle();
    await expect(cache.get(1100)).resolves.toBe("nuevo");
  });

  it("pasada la ventana de stale, espera la lectura nueva", async () => {
    const load = vi.fn().mockResolvedValueOnce("viejo").mockResolvedValueOnce("nuevo");
    const cache = make(load, { staleMs: 500 });
    await cache.get(0);

    await expect(cache.get(1500)).resolves.toBe("nuevo");
  });

  it("las llamadas simultáneas en frío comparten una sola lectura", async () => {
    const load = vi.fn().mockResolvedValue("v");
    const cache = make(load);

    const results = await Promise.all([cache.get(), cache.get(), cache.get()]);

    expect(load).toHaveBeenCalledTimes(1);
    expect(results).toEqual(["v", "v", "v"]);
  });

  it("sin valor anterior, un error devuelve el degradado sin cachearlo y la próxima llamada reintenta", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const load = vi.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValue("ok");
    const cache = make(load);

    await expect(cache.get(0)).resolves.toBe("degradado");
    await expect(cache.get(1)).resolves.toBe("ok");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("con un valor anterior, un error sigue sirviendo el último valor bueno (no el degradado) y reintenta", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const load = vi
      .fn()
      .mockResolvedValueOnce("bueno")
      .mockRejectedValueOnce(new Error("base caída"))
      .mockRejectedValueOnce(new Error("base caída"))
      .mockResolvedValueOnce("recuperado");
    const cache = make(load, { staleMs: 500 });
    await cache.get(0);

    // Dentro de la ventana de stale: el fallo de fondo no cambia lo servido.
    await expect(cache.get(1000)).resolves.toBe("bueno");
    await settle();
    // Fuera de la ventana: la lectura falla, pero se sirve el último valor bueno en vez de una página vacía.
    await expect(cache.get(5000)).resolves.toBe("bueno");
    await expect(cache.get(5001)).resolves.toBe("recuperado");
  });

  it("TTL con jitter: la vigencia cae entre ttl × (1 − jitter) y ttl", async () => {
    const load = vi.fn().mockResolvedValue("v");
    // random() = 1 → el recorte máximo: vence al 90 % del TTL.
    const cache = make(load, { jitter: 0.1, random: () => 1 });
    await cache.get(0);

    await cache.get(899);
    expect(load).toHaveBeenCalledTimes(1);
    await cache.get(900);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("con jitter, cachés iguales creadas a la vez no vencen en el mismo instante", async () => {
    const loads = [vi.fn().mockResolvedValue("v"), vi.fn().mockResolvedValue("v")];
    const caches = [make(loads[0]!, { jitter: 0.1, random: () => 0.05 }), make(loads[1]!, { jitter: 0.1, random: () => 0.95 })];
    await Promise.all(caches.map((cache) => cache.get(0)));
    // En t = 940 la primera (vence en 995) sigue fresca y la segunda (vence en 905) ya recalcula.
    await Promise.all(caches.map((cache) => cache.get(940)));
    expect(loads.map((load) => load.mock.calls.length)).toEqual([1, 2]);
  });

  it("reset vacía la caché", async () => {
    const load = vi.fn().mockResolvedValue("v");
    const cache = make(load);

    await cache.get(0);
    cache.reset();
    await cache.get(1);

    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe("createKeyedTtlCache", () => {
  const keyed = (load: (key: string) => Promise<string>) =>
    createKeyedTtlCache<string>({ ttlMs: 1000, maxEntries: 2, load, onError: () => "degradado", errorLabel: "falló", jitter: 0 });

  it("guarda un valor por clave", async () => {
    const load = vi.fn(async (key: string) => `valor de ${key}`);
    const cache = keyed(load);
    await expect(cache.get("a", 0)).resolves.toBe("valor de a");
    await expect(cache.get("b", 0)).resolves.toBe("valor de b");
    await expect(cache.get("a", 1)).resolves.toBe("valor de a");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("al pasar el tope descarta la clave usada hace más tiempo", async () => {
    const load = vi.fn(async (key: string) => key);
    const cache = keyed(load);
    for (const key of ["a", "b", "a", "c"]) await cache.get(key, 0);
    await cache.get("a", 0);
    expect(load).toHaveBeenCalledTimes(3);
    await cache.get("b", 0);
    expect(load.mock.calls.map(([key]) => key)).toEqual(["a", "b", "c", "b"]);
  });
});
