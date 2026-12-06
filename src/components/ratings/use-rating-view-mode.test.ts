import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RATING_VIEW_MODE_STORAGE_KEY, parseRatingViewMode } from "./rating-view-mode";
import { useRatingViewMode } from "./use-rating-view-mode";

// El entorno de test no expone un `localStorage` funcional; se instala un doble
// en memoria. El caso "lanza" lo reemplaza por uno que tira.
function installStorage(impl: Partial<Storage>) {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: impl,
  });
}

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  } as unknown as Storage;
}

describe("parseRatingViewMode", () => {
  it("acepta los dos modos", () => {
    expect(parseRatingViewMode("wall")).toBe("wall");
    expect(parseRatingViewMode("list")).toBe("list");
  });

  it("traduce los valores de la versión de tres modos", () => {
    expect(parseRatingViewMode("graphic")).toBe("wall");
    expect(parseRatingViewMode("detailed")).toBe("list");
    expect(parseRatingViewMode("index")).toBe("list");
  });

  it("cualquier otro valor cae en el Muro", () => {
    expect(parseRatingViewMode(null)).toBe("wall");
    expect(parseRatingViewMode("loco")).toBe("wall");
    expect(parseRatingViewMode("toString")).toBe("wall");
  });
});

describe("useRatingViewMode", () => {
  beforeEach(() => {
    installStorage(memoryStorage());
  });

  it("sin preferencia guardada arranca en 'wall'", () => {
    const { result } = renderHook(() => useRatingViewMode());
    expect(result.current[0]).toBe("wall");
  });

  it("respeta una preferencia guardada válida", () => {
    window.localStorage.setItem(RATING_VIEW_MODE_STORAGE_KEY, "list");
    const { result } = renderHook(() => useRatingViewMode());
    expect(result.current[0]).toBe("list");
  });

  it.each([
    ["graphic", "wall"],
    ["detailed", "list"],
    ["index", "list"],
  ] as const)("una preferencia vieja '%s' se lee como '%s' y se reescribe la clave", (old, migrated) => {
    window.localStorage.setItem(RATING_VIEW_MODE_STORAGE_KEY, old);
    const { result } = renderHook(() => useRatingViewMode());
    expect(result.current[0]).toBe(migrated);
    expect(window.localStorage.getItem(RATING_VIEW_MODE_STORAGE_KEY)).toBe(migrated);
  });

  it("un valor ya nuevo no se reescribe", () => {
    const storage = memoryStorage();
    storage.setItem(RATING_VIEW_MODE_STORAGE_KEY, "list");
    const setItem = vi.spyOn(storage, "setItem");
    installStorage(storage);
    renderHook(() => useRatingViewMode());
    expect(setItem).not.toHaveBeenCalled();
  });

  it("ignora un valor guardado inválido", () => {
    window.localStorage.setItem(RATING_VIEW_MODE_STORAGE_KEY, "loco");
    const { result } = renderHook(() => useRatingViewMode());
    expect(result.current[0]).toBe("wall");
  });

  it("persiste el nuevo modo al actualizar", () => {
    const { result } = renderHook(() => useRatingViewMode());
    act(() => result.current[1]("list"));
    expect(result.current[0]).toBe("list");
    expect(window.localStorage.getItem(RATING_VIEW_MODE_STORAGE_KEY)).toBe("list");
  });

  it("`ready` es verdadero una vez leída la preferencia guardada", () => {
    window.localStorage.setItem(RATING_VIEW_MODE_STORAGE_KEY, "list");
    const { result } = renderHook(() => useRatingViewMode());
    expect(result.current[2]).toBe(true);
    expect(result.current[0]).toBe("list");
  });

  it("`ready` también llega si el almacenamiento lanza", () => {
    installStorage({
      getItem: vi.fn(() => {
        throw new Error("bloqueado");
      }),
    });
    const { result } = renderHook(() => useRatingViewMode());
    expect(result.current[2]).toBe(true);
  });

  it("si reescribir el valor viejo falla, igual usa el modo traducido", () => {
    installStorage({
      getItem: vi.fn(() => "index"),
      setItem: vi.fn(() => {
        throw new Error("bloqueado");
      }),
    });
    const { result } = renderHook(() => useRatingViewMode());
    expect(result.current[0]).toBe("list");
    expect(result.current[2]).toBe(true);
  });

  it("usa la clave propia de valoraciones", () => {
    expect(RATING_VIEW_MODE_STORAGE_KEY).toBe("music-platform:rating-view-mode");
  });

  it("no rompe si el almacenamiento lanza", () => {
    installStorage({
      getItem: vi.fn(() => {
        throw new Error("bloqueado");
      }),
      setItem: vi.fn(() => {
        throw new Error("bloqueado");
      }),
    });
    const { result } = renderHook(() => useRatingViewMode());
    expect(result.current[0]).toBe("wall");
    act(() => result.current[1]("list"));
    expect(result.current[0]).toBe("list");
  });
});
