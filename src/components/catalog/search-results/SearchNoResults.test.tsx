import { describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactElement } from "react";

const mocks = vi.hoisted(() => ({ findInAllOtherTypes: vi.fn() }));
vi.mock("@/services/catalog/search/other-type", () => ({ findInAllOtherTypes: mocks.findInAllOtherTypes }));
vi.mock("next-intl/server", () => {
  const rich = (_key: string, tags: { suggestion: () => unknown }) => tags.suggestion();
  return { getTranslations: vi.fn().mockResolvedValue(Object.assign((key: string) => key, { rich })) };
});
vi.mock("@/i18n/navigation", () => ({ Link: () => null }));

const { OtherTypesFound, SearchNoResults } = await import("./SearchNoResults");

const flatten = (node: unknown): ReactElement[] => {
  if (!isValidElement(node)) return Array.isArray(node) ? node.flatMap(flatten) : [];
  return [node, ...flatten((node.props as { children?: unknown }).children)];
};
const named = (tree: ReactElement[], name: string) => tree.filter((el) => (el.type as { name?: string }).name === name);

describe("OtherTypesFound (redesign-search-phase3)", () => {
  it("una tarjeta por tipo con coincidencias locales y, debajo, los accesos simples", async () => {
    mocks.findInAllOtherTypes.mockResolvedValue([{ type: "song", rows: [{ key: "k", title: "Kid A Mnesia", query: "kid a mnesia" }] }]);
    const tree = flatten(await OtherTypesFound({ query: "kid a mnesia", type: "album" }));
    expect(mocks.findInAllOtherTypes).toHaveBeenCalledWith("album", "kid a mnesia");
    expect(named(tree, "OtherTypeRows")).toHaveLength(1);
    expect(named(tree, "SearchTypeSwitch")).toHaveLength(1);
  });

  it("sin coincidencias locales, solo los accesos simples", async () => {
    mocks.findInAllOtherTypes.mockResolvedValue([]);
    const tree = flatten(await OtherTypesFound({ query: "qzxvbnmqk", type: "album" }));
    expect(named(tree, "OtherTypeRows")).toHaveLength(0);
    expect(named(tree, "SearchTypeSwitch")).toHaveLength(1);
  });
});

describe("SearchNoResults", () => {
  it("la sugerencia se reconoce como enlace sin depender del color", async () => {
    // La auditoría de accesibilidad no abre este estado: exige que MusicBrainz responda y los E2E corren sin internet.
    const tree = flatten(await SearchNoResults({ query: "pink floid", type: "artist", suggestion: "Pink Floyd", searchedRemote: true }));
    const link = tree.find((el) => (el.props as { children?: unknown }).children === "Pink Floyd");
    expect((link?.props as { className: string }).className.split(" ")).toContain("underline");
  });
});
