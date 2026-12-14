import { renderHook } from "@testing-library/react";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { parseFeedFilters } from "@/components/feed/feed-filters";
import { parseMyListFilters, parseSavedListFilters } from "@/components/lists/list-url-filters";
import { parseFollowedArtistFilters } from "@/components/catalog/followed-artist-filters";
import { parseWantToListenFilters } from "@/components/want-to-listen/want-to-listen-shared";
import { parseConnectionFilters } from "@/services/social/connection-filters";
import { singleParam, toRawSearchParams } from "./search-params";
import { useUrlFilters } from "./use-url-filters";

const at = (query: string) => {
  const params = new URLSearchParams(query);
  return function Wrapper({ children }: { children: ReactNode }) {
    return <SearchParamsContext.Provider value={params}>{children}</SearchParamsContext.Provider>;
  };
};
const parse = (params: ReturnType<typeof toRawSearchParams>) => ({ q: singleParam(params.q) ?? "" });

describe("useUrlFilters", () => {
  it("la URL manda sobre las props, también cuando ya no trae filtros", () => {
    expect(renderHook(() => useUrlFilters(parse, { q: "" }), { wrapper: at("q=ban") }).result.current).toEqual({ q: "ban" });
    expect(renderHook(() => useUrlFilters(parse, { q: "ban" }), { wrapper: at("") }).result.current).toEqual({ q: "" });
  });

  it("sin router usa los de las props", () => {
    expect(renderHook(() => useUrlFilters(parse, { q: "ban" })).result.current).toEqual({ q: "ban" });
  });
});

describe("filtros de la URL: lo inválido se ignora", () => {
  const raw = (query: string) => toRawSearchParams(new URLSearchParams(query));
  it("feed", () => {
    const authors = [{ id: "1", username: "ana", displayName: null }] as Parameters<typeof parseFeedFilters>[1];
    expect(parseFeedFilters(raw("kind=review&author=ana&q=%20x%20"), authors)).toEqual({ kind: "review", author: "ana", q: "x" });
    expect(parseFeedFilters(raw("kind=nope&author=otra&q=a&q=b"), authors)).toEqual({ kind: "", author: "", q: "" });
  });
  it("listas", () => {
    expect(parseMyListFilters(raw("type=artist&theme=none&sort=alpha"))).toEqual({ q: "", entityType: "artist", theme: "none", sort: "alpha" });
    expect(parseMyListFilters(raw("type=x&theme=x&sort=x"))).toEqual({ q: "", entityType: "", theme: "", sort: "recent" });
    expect(parseSavedListFilters(raw("theme=history")).theme).toBe("");
  });
  it("artistas, pendientes y conexiones", () => {
    expect(parseFollowedArtistFilters(raw("sort=alpha&segment=x"))).toEqual({ q: "", sort: "alpha", segment: "all" });
    expect(parseWantToListenFilters(raw("type=artist&sort=x"))).toEqual({ type: "artist" });
    const params = raw("segment=mutual&sort=x");
    expect(parseConnectionFilters(params, { defaultSort: "name", isOwn: false })).toEqual({ q: "", sort: "name", segment: "all" });
    expect(parseConnectionFilters(params, { defaultSort: "recent", isOwn: true }).segment).toBe("mutual");
  });
});
