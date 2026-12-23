import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { IdentityCard } from "./IdentityCard";
import type { ShowcaseEntity } from "@/services/profiles/showcase";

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

const artist: ShowcaseEntity = {
  type: "artist",
  id: "ar1",
  title: "Radiohead",
  artistName: null,
  coverThumbUrl: null,
};
const album: ShowcaseEntity = {
  type: "release-group",
  id: "rg1",
  title: "Blonde",
  artistName: "Frank Ocean",
  coverThumbUrl: null,
};
const anthem: ShowcaseEntity = {
  type: "recording",
  id: "rec1",
  title: "Idioteque",
  artistName: "Radiohead",
  coverThumbUrl: null,
};

describe("IdentityCard", () => {
  it("no renderiza nada sin artista, álbum ni himno definitorios (spec profile-showcase, 'Ningún elemento de identidad')", async () => {
    expect(await IdentityCard({ identityCard: { artist: null, album: null, anthem: null } })).toBeNull();
  });

  it("se compone con lo que exista, sin huecos (spec profile-showcase, 'Tarjeta de Identidad incompleta')", async () => {
    renderWithIntl(await IdentityCard({ identityCard: { artist: null, album: null, anthem } }));
    expect(screen.getByText("Idioteque")).toBeInTheDocument();
    expect(screen.queryByText("identityCard.artistHeading")).not.toBeInTheDocument();
    expect(screen.queryByText("identityCard.albumHeading")).not.toBeInTheDocument();
  });

  it("renderiza los tres elementos, cada uno enlazado a su página de catálogo", async () => {
    renderWithIntl(await IdentityCard({ identityCard: { artist, album, anthem } }));
    expect(screen.getAllByText("Radiohead")).toHaveLength(2); // artista + artista acreditado del himno
    expect(screen.getByText("Blonde")).toBeInTheDocument();
    expect(screen.getByText("Frank Ocean")).toBeInTheDocument();
    expect(screen.getByText("Idioteque")).toBeInTheDocument();

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      expect.stringContaining("/artist/ar1"),
      expect.stringContaining("/album/rg1"),
      expect.stringContaining("/song/rec1"),
    ]);
  });

  // openspec: add-artist-portrait-fallback
  it("el artista con foto va en círculo; con la carátula de respaldo (imageKind: cover), cuadrada", async () => {
    const withPhoto = { ...artist, coverThumbUrl: "https://upload.wikimedia.org/foto.jpg" };
    const { unmount } = renderWithIntl(await IdentityCard({ identityCard: { artist: withPhoto, album: null, anthem: null } }));
    expect(screen.getByTestId("cover").className).toContain("rounded-full");
    unmount();

    renderWithIntl(
      await IdentityCard({ identityCard: { artist: { ...artist, coverThumbUrl: "/covers/sin-foto.webp", imageKind: "cover" }, album: null, anthem: null } }),
    );
    expect(screen.getByTestId("cover").className).not.toContain("rounded-full");
    expect(screen.getByTestId("cover").className).toContain("rounded-md");
  });

  it("va bajo el rótulo «Identidad musical» (spec social-profiles, 'Cabecera del perfil')", async () => {
    renderWithIntl(await IdentityCard({ identityCard: { artist, album, anthem } }));
    expect(screen.getByRole("heading", { name: "identityCard.heading" })).toBeInTheDocument();
  });

  it("a 390 px cada elemento puede encogerse y los títulos se recortan en dos líneas", async () => {
    renderWithIntl(await IdentityCard({ identityCard: { artist, album, anthem } }));
    for (const item of screen.getAllByRole("listitem")) expect(item).toHaveClass("min-w-0");
    expect(screen.getByText("Blonde")).toHaveClass("line-clamp-2");
  });

  it("muestra la foto del artista definitorio, en círculo", async () => {
    renderWithIntl(
      await IdentityCard({
        identityCard: { artist: { ...artist, coverThumbUrl: "https://upload.wikimedia.org/radiohead.jpg" }, album, anthem: null },
      }),
    );
    const [artistCover, albumCover] = screen.getAllByTestId("cover");
    expect(artistCover).toHaveAttribute("data-cover", "https://upload.wikimedia.org/radiohead.jpg");
    expect(artistCover).toHaveClass("rounded-full");
    expect(albumCover).not.toHaveClass("rounded-full");
  });

  it("vinilo detrás del álbum y del himno, decorativo, que asoma con cursor o foco y respeta el movimiento reducido", async () => {
    const { container } = renderWithIntl(await IdentityCard({ identityCard: { artist, album, anthem } }));
    const vinyls = container.querySelectorAll("[data-vinyl]");
    expect(vinyls).toHaveLength(2); // el artista no lleva vinilo
    for (const vinyl of vinyls) {
      expect(vinyl).toHaveAttribute("aria-hidden", "true");
      expect(vinyl).toHaveClass("group-hover:translate-x-[36%]", "group-focus-visible:translate-x-[36%]");
      expect(vinyl).toHaveClass("motion-reduce:transition-none", "[@media(hover:none)]:translate-x-[14%]");
    }
    // La etiqueta usa el tono del perfil.
    expect(vinyls[0]!.querySelector("span")).toHaveClass("bg-[var(--profile-tone,var(--color-amber))]");
  });
});
