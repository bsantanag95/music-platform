import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { COLLECTION_VIEW_MODE_STORAGE_KEY } from "./collection-view-mode";
import { useCollectionViewMode } from "./use-collection-view-mode";

// El entorno de test no expone un `localStorage` funcional; se instala un doble
// en memoria. El caso "lanza" lo reemplaza por uno que tira.
function installStorage(impl: Partial<Storage>) {
  Object.defineProperty(window, "localStorage", { configurable: true, value: impl });
}

function memoryStorage(savedMode?: string) {
  const map = new Map<string, string>(savedMode ? [[COLLECTION_VIEW_MODE_STORAGE_KEY, savedMode]] : []);
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  } as unknown as Storage;
}

describe("useCollectionViewMode", () => {
  beforeEach(() => {
    installStorage(memoryStorage());
  });

  it("sin preferencia guardada arranca en 'shelf'", () => {
    const { result } = renderHook(() => useCollectionViewMode());
    expect(result.current[0]).toBe("shelf");
  });

  it("respeta una preferencia guardada válida", () => {
    installStorage(memoryStorage("spines"));
    const { result } = renderHook(() => useCollectionViewMode());
    expect(result.current[0]).toBe("spines");
  });

  it("ignora un valor guardado inválido", () => {
    window.localStorage.setItem(COLLECTION_VIEW_MODE_STORAGE_KEY, "loco");
    const { result } = renderHook(() => useCollectionViewMode());
    expect(result.current[0]).toBe("shelf");
  });

  it("queda listo tras leer la preferencia, también si el almacenamiento lanza", () => {
    const { result } = renderHook(() => useCollectionViewMode());
    expect(result.current[2]).toBe(true);
    installStorage({
      getItem: () => {
        throw new Error("bloqueado");
      },
    });
    const blocked = renderHook(() => useCollectionViewMode());
    expect(blocked.result.current[0]).toBe("shelf");
    expect(blocked.result.current[2]).toBe(true);
  });

  it("persiste el nuevo modo al actualizar", () => {
    const { result } = renderHook(() => useCollectionViewMode());
    act(() => result.current[1]("list"));
    expect(result.current[0]).toBe("list");
    expect(window.localStorage.getItem(COLLECTION_VIEW_MODE_STORAGE_KEY)).toBe("list");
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
    const { result } = renderHook(() => useCollectionViewMode());
    expect(result.current[0]).toBe("shelf");
    act(() => result.current[1]("spines"));
    expect(result.current[0]).toBe("spines");
  });
});
