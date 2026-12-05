import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { ConversationStrip } from "./ConversationStrip";

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn().mockResolvedValue((key: string, values?: Record<string, unknown>) =>
    values ? `${key}(${JSON.stringify(values)})` : key,
  ),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/CoverThumb", () => ({ CoverThumb: () => <span data-testid="cover" /> }));

const album = {
  releaseGroupId: "rg1",
  title: "In Rainbows",
  coverThumbUrl: null,
  artistName: "Radiohead",
  artistId: "art1",
  people: 6,
};

async function renderStrip(conversations: (typeof album)[]) {
  return render(<>{await ConversationStrip({ conversations })}</>);
}

describe("ConversationStrip", () => {
  it("muestra cada disco con carátula, título, artista y la cifra desde 5 personas", async () => {
    await renderStrip([album, { ...album, releaseGroupId: "rg2", title: "Blonde", artistName: "Frank Ocean", people: 3 }]);

    expect(screen.getByRole("heading", { name: "community.rail.conversationTitle" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "In Rainbows" }).getAttribute("href")).toContain("rg1");
    expect(screen.getByRole("link", { name: "Radiohead" })).toBeInTheDocument();
    expect(screen.getAllByTestId("cover")).toHaveLength(2);
    expect(screen.getByText(/community\.rail\.people\(\{"count":6\}\)/)).toBeInTheDocument();
    expect(screen.queryByText(/"count":3/)).not.toBeInTheDocument();
  });

  it("sin discos no renderiza nada", async () => {
    const { container } = await renderStrip([]);

    expect(container).toBeEmptyDOMElement();
  });
});
