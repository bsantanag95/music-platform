import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import type { WantToListenEntry } from "@/lib/api/schemas/want-to-listen";
import { EntryMedia } from "./entry-parts";

// La imagen se sustituye por un marcador con su clase, para comprobar la forma: círculo para la foto de un artista,
// cuadrado para una carátula (openspec: add-artist-portrait-fallback).
vi.mock("@/components/catalog/CoverThumb", () => ({
  CoverThumb: ({ cover, className }: { cover: string | null; className?: string }) => (
    <span data-testid="cover" data-cover={cover ?? ""} className={className} />
  ),
}));

const artistEntry = (target: Partial<WantToListenEntry["target"]>): WantToListenEntry => ({
  id: "e1",
  targetType: "artist",
  createdAt: "2026-01-02T00:00:00Z",
  target: { id: "a1", title: "Ammar", coverThumbUrl: null, ...target },
});

describe("EntryMedia · imagen de un artista", () => {
  it("con foto va en círculo", () => {
    const { getByTestId } = render(<EntryMedia entry={artistEntry({ coverThumbUrl: "https://example.com/foto.webp" })} className="size-10" />);
    expect(getByTestId("cover").className).toContain("!rounded-full");
  });

  it("con la carátula de respaldo (imageKind: cover) va cuadrada, sin círculo", () => {
    const { getByTestId } = render(
      <EntryMedia entry={artistEntry({ coverThumbUrl: "/covers/sin-foto.webp", imageKind: "cover" })} className="size-10" />,
    );
    expect(getByTestId("cover").getAttribute("data-cover")).toBe("/covers/sin-foto.webp");
    expect(getByTestId("cover").className).not.toContain("rounded-full");
  });
});
