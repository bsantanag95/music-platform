import { act, render, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { describe, expect, it, vi } from "vitest";
import { parseMyListFilters } from "@/components/lists/list-url-filters";
import { useListFilters } from "@/components/lists/use-list-filters";
import { useProgressFilters } from "@/components/progress/use-progress-filters";
import { NextHistory, refreshNextRouter } from "@/test/next-history";
import { afterRouterMount, replaceSearchParams, replaceUrl } from "./router-url";

describe("router-url", () => {
  it("la URL escrita al montar y después sobrevive a una actualización del router", async () => {
    function Page() {
      useEffect(() => afterRouterMount(() => replaceUrl("/es/p?q=uno")), []);
      return null;
    }
    render(<NextHistory url="/es/p"><Page /></NextHistory>);
    await waitFor(() => expect(window.location.search).toBe("?q=uno"));
    expect(refreshNextRouter()).toBe("/es/p?q=uno");

    replaceSearchParams(new URLSearchParams("q=dos"));
    expect(refreshNextRouter()).toBe("/es/p?q=dos");
    replaceSearchParams(new URLSearchParams());
    expect(refreshNextRouter()).toBe("/es/p");
  });

  it("no escribe un query que ya es el mismo", () => {
    window.history.replaceState(null, "", "/es/p?q=a%20b");
    const spy = vi.spyOn(window.history, "replaceState");
    replaceSearchParams(new URLSearchParams({ q: "a b" }));
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("al desmontar antes de tiempo no escribe", async () => {
    vi.useFakeTimers();
    const task = vi.fn();
    afterRouterMount(task)();
    vi.runAllTimers();
    expect(task).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe("filtros en la URL tras una actualización del router", () => {
  it("useListFilters conserva los filtros y el resto del query", async () => {
    let hook!: ReturnType<typeof useListFilters>;
    function Page() {
      hook = useListFilters(undefined, { parseUrl: parseMyListFilters });
      return null;
    }
    render(<NextHistory url="/es/me/lists?tab=mine"><Page /></NextHistory>);
    act(() => hook.setFilters((current) => ({ ...current, entityType: "artist" })));
    await waitFor(() => expect(window.location.search).toBe("?tab=mine&type=artist"));
    expect(refreshNextRouter()).toBe("/es/me/lists?tab=mine&type=artist");
    act(() => hook.clear());
    await waitFor(() => expect(window.location.search).toBe("?tab=mine"));
    expect(refreshNextRouter()).toBe("/es/me/lists?tab=mine");
  });

  it("useProgressFilters conserva los filtros y quita al montar lo que es el valor por defecto", async () => {
    const defaults = { q: "", sort: "recent" };
    let set!: (key: "q" | "sort", value: string) => void;
    function Page() {
      [, set] = useProgressFilters(defaults, () => ({}));
      return null;
    }
    render(<NextHistory url="/es/me/progress?tab=caminos&sort=recent"><Page /></NextHistory>);
    await waitFor(() => expect(window.location.search).toBe("?tab=caminos"));
    expect(refreshNextRouter()).toBe("/es/me/progress?tab=caminos");
    act(() => set("q", "deep"));
    await waitFor(() => expect(window.location.search).toBe("?tab=caminos&q=deep"));
    expect(refreshNextRouter()).toBe("/es/me/progress?tab=caminos&q=deep");
  });
});
