import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { WatchLinkView } from "@/services/catalog/watch-links";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string, values?: Record<string, string | number>) =>
    values ? `${key}:${Object.values(values).join(",")}` : key,
}));
vi.mock("@/components/catalog-reports/SuggestWatchLinkButton", () => ({ SuggestWatchLinkButton: () => <span>suggest</span> }));
vi.mock("./WatchLinksManager", () => ({ WatchLinksManager: () => <span>manager</span> }));
vi.mock("@/services/catalog/watch-links", async () => {
  const { WATCH_OFFER_KINDS } = await import("@/lib/watch-links");
  return {
    groupWatchLinks: (links: WatchLinkView[]) =>
      WATCH_OFFER_KINDS.map((offerKind) => ({ offerKind, links: links.filter((l) => l.offerKind === offerKind) })).filter(
        (g) => g.links.length > 0,
      ),
  };
});

const { WatchLinks } = await import("./WatchLinks");

const link = (n: number, offerKind: WatchLinkView["offerKind"] = "free"): WatchLinkView => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  provider: "youtube",
  offerKind,
  source: "curator",
  url: null,
  hidden: false,
});

const base = { releaseGroupId: "rg", title: "Live", canSuggest: false, canCurate: false };

describe("WatchLinks", () => {
  it("agrupa por tipo de oferta y manda cada clic por la redirección propia, sin mostrar la URL", async () => {
    const links = [link(1, "physical"), link(2, "free")];
    render(await WatchLinks({ ...base, links, curatorLinks: links }));
    const anchors = screen.getAllByRole("link");
    expect(anchors.map((a) => a.getAttribute("href"))).toEqual([`/api/out/watch/${links[1]!.id}`, `/api/out/watch/${links[0]!.id}`]);
    expect(anchors[0]).toHaveAttribute("target", "_blank");
    expect(anchors[0]?.getAttribute("rel")).toContain("noopener");
    expect(screen.getByText("availability")).toBeInTheDocument();
  });

  it("sin enlaces muestra el estado vacío y no el aviso de país", async () => {
    render(await WatchLinks({ ...base, links: [], curatorLinks: [] }));
    expect(screen.getByText(/^empty/)).toBeInTheDocument();
    expect(screen.queryByText("availability")).not.toBeInTheDocument();
  });

  it("más de 8 enlaces deja el resto tras «Ver N más»", async () => {
    const links = Array.from({ length: 11 }, (_, i) => link(i + 1));
    const { container } = render(await WatchLinks({ ...base, links, curatorLinks: links }));
    expect(screen.getByText("more:3")).toBeInTheDocument();
    expect(container.querySelector("details")?.querySelectorAll("a")).toHaveLength(3);
  });

  it("sugerir solo con sesión y gestionar solo con permiso de curación", async () => {
    const { unmount } = render(await WatchLinks({ ...base, links: [link(1)], curatorLinks: [link(1)] }));
    expect(screen.queryByText("suggest")).not.toBeInTheDocument();
    expect(screen.queryByText("manager")).not.toBeInTheDocument();
    unmount();
    render(await WatchLinks({ ...base, canSuggest: true, canCurate: true, links: [link(1)], curatorLinks: [link(1)] }));
    expect(screen.getByText("suggest")).toBeInTheDocument();
    expect(screen.getByText("manager")).toBeInTheDocument();
  });
});
