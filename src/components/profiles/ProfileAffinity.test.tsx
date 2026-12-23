import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { ProfileAffinity } from "./ProfileAffinity";
import type { ProfileAffinity as ProfileAffinityData } from "@/services/profiles/affinity";

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn().mockResolvedValue((key: string) => key),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("@/components/catalog/CoverThumb", () => ({
  CoverThumb: ({ cover, className }: { cover: string | null; className?: string }) => (
    <span data-testid="cover" data-cover={cover ?? ""} className={className} />
  ),
}));

const artist = (id: string, extra: Record<string, unknown> = {}) => ({
  type: "artist" as const,
  id,
  title: `Artista ${id}`,
  artistName: null,
  coverThumbUrl: null,
  ...extra,
});

const affinity = (entities: ReturnType<typeof artist>[]): ProfileAffinityData => ({
  sharedFavorites: [],
  sharedHighRatings: [],
  sharedFollowedArtists: entities,
  mutualFollowers: 0,
});

// openspec: add-artist-portrait-fallback. En la línea compacta la foto de un artista va en círculo; la carátula de
// respaldo (`imageKind: "cover"`) va cuadrada, nunca estirada a círculo.
describe("ProfileAffinity compacta · imagen de un artista", () => {
  it("foto en círculo y carátula de respaldo cuadrada", async () => {
    renderWithIntl(
      await ProfileAffinity({
        compact: true,
        affinity: affinity([
          artist("a1", { coverThumbUrl: "https://upload.wikimedia.org/foto.jpg" }),
          artist("a2", { coverThumbUrl: "/covers/sin-foto.webp", imageKind: "cover" }),
        ]),
      }),
    );
    const [photo, cover] = screen.getAllByTestId("cover");
    expect(photo!.className).toContain("rounded-full");
    expect(cover!.getAttribute("data-cover")).toBe("/covers/sin-foto.webp");
    expect(cover!.className).not.toContain("rounded-full");
  });
});
